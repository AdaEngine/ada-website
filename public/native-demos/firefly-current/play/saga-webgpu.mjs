// This must be read from the created GPUDevice, never its adapter.
export function sampledTextureLimitFromDevice(device) {
    const value = device?.limits?.maxSampledTexturesPerShaderStage;
    if (!Number.isInteger(value) || value <= 0 || value > 0xffffffff) {
        throw new Error("Invalid WebGPU device sampled texture limit");
    }
    return value;
}

const limit = 16 * 1024 * 1024;
const text = new TextDecoder("utf-8", { fatal: true });

export function textureBlockRows(format, height) {
    const astc = /^astc-(\d+)x(\d+)-/.exec(format);
    const blockHeight = astc ? Number(astc[2]) : /^(bc|etc2-|eac-)/.test(format) ? 4 : 1;
    return height / blockHeight;
}

export function indirectDrawHasCapacity({ indexed, vertices, instances, count }) {
    return (indexed || vertices > 0) && instances > 0 && count > 0;
}

export function groupSubmissionRetirements(queue, schedule, maximumGroupSize) {
    let pending;
    function flush(group, fence) {
        if (pending !== group) return;
        pending = undefined;
        try {
            group.resolve(fence ?? queue.onSubmittedWorkDone());
        } catch (error) {
            group.reject(error);
        }
    }
    function include() {
        if (!pending) {
            const group = { size: 0 };
            group.completion = new Promise((resolve, reject) => {
                group.resolve = resolve;
                group.reject = reject;
            });
            // A scope may still be resolving when the GPU fence fails.
            group.completion.catch(() => {});
            pending = group;
            schedule(() => flush(group));
        }
        const group = pending;
        if (++group.size >= maximumGroupSize) flush(group);
        return group.completion;
    }
    return {
        include,
        followFence(fence) {
            if (pending) flush(pending, fence);
        },
    };
}

function samePassView(a, b) {
    return a.view === b.view && a.texture === b.texture && a.mipLevel === b.mipLevel;
}

function sameOptionalVector(a, b) {
    return a === b || (a && b && a.length === b.length && a.every((v, i) => v === b[i]));
}

export function compatibleWebRenderDraws(a, b) {
    if (b.type !== "render" || a.pipeline !== b.pipeline || a.indirect || b.indirect ||
        a.timestampWrites || b.timestampWrites || a.occlusion || b.occlusion ||
        a.unsafePassBindings || b.unsafePassBindings || a.immediates.length || b.immediates.length ||
        !sameOptionalVector(a.viewport, b.viewport) || !sameOptionalVector(a.scissor, b.scissor) ||
        a.vertexBuffers.length !== b.vertexBuffers.length ||
        a.vertexBuffers.some((binding, i) => binding.slot !== b.vertexBuffers[i].slot) ||
        a.bindings.size !== b.bindings.size || [...a.bindings.keys()].some(group => !b.bindings.has(group))) return false;
    if (!a.count || !b.count || !a.instanceCount || !b.instanceCount || b.scissor?.slice(2).includes(0)) return false;
    if (a.colors.length !== b.colors.length || a.colors.some((color, i) => {
        const next = b.colors[i];
        if (!color || !next) return color !== next;
        return color.resolve || next.resolve || color.storeOp !== "store" ||
            next.loadOp !== "load" || next.storeOp !== "store" ||
            color.depthSlice !== next.depthSlice || !samePassView(color.target, next.target);
    })) return false;
    const x = a.depth, y = b.depth;
    if (!x || !y) return x === y;
    if (!samePassView(x, y) || x.stencilReference !== y.stencilReference) return false;
    for (const aspect of ["depth", "stencil"]) {
        if (x[aspect + "ReadOnly"] !== y[aspect + "ReadOnly"]) return false;
        const load = aspect + "LoadOp", store = aspect + "StoreOp";
        if (x[load] !== undefined || y[load] !== undefined || x[store] !== undefined || y[store] !== undefined) {
            if (x[store] !== "store" || y[load] !== "load" || y[store] !== "store") return false;
        }
    }
    return true;
}

export function webVertexBufferLayout(arrayStride, stepMode, attributes) {
    return attributes.length ? { arrayStride, stepMode, attributes } : null;
}

export function indirectVertexCapacities(layouts, bindings) {
    const maximumCapacity = 2 ** 32;
    let vertices = maximumCapacity, instances = maximumCapacity;
    const bySlot = new Map(bindings.map(binding => [binding.slot, binding]));
    for (const [slot, layout] of layouts.entries()) {
        if (layout.attributeEnd === 0) continue;
        const binding = bySlot.get(slot);
        if (!binding) throw new Error("Missing WebGPU vertex buffer binding");
        const remaining = binding.buffer.size - binding.offset - layout.attributeEnd;
        const capacity = remaining < 0 ? 0 : layout.arrayStride === 0 ? maximumCapacity :
            Math.floor(remaining / layout.arrayStride) + 1;
        if (layout.stepMode === "instance") instances = Math.min(instances, capacity);
        else vertices = Math.min(vertices, capacity);
    }
    return { vertices, instances };
}

class Reader {
    constructor(bytes) {
        this.bytes = bytes;
        this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        this.offset = 0;
    }
    word() {
        const value = this.view.getUint32(this.offset, true);
        this.offset += 4;
        return value;
    }
    wide() {
        const value = this.view.getBigUint64(this.offset, true);
        this.offset += 8;
        return value;
    }
    float() {
        const value = this.view.getFloat64(this.offset, true);
        this.offset += 8;
        return value;
    }
    id() { return `${this.wide()}:${this.wide()}`; }
    size() {
        const value = Number(this.wide());
        if (!Number.isSafeInteger(value)) throw new Error("Invalid WebGPU size");
        return value;
    }
    take(count) {
        const end = this.offset + count;
        if (end > this.bytes.length) throw new Error("Truncated WebGPU packet");
        const value = this.bytes.subarray(this.offset, end);
        this.offset = end;
        return value;
    }
    string() { return text.decode(this.take(this.word())); }
    list(read) {
        const count = this.word();
        if (count > (this.bytes.length - this.offset) / 4) throw new Error("Invalid WebGPU list length");
        return Array.from({ length: count }, read);
    }
    done() {
        if (this.offset !== this.bytes.length) throw new Error("Trailing WebGPU packet data");
    }
}

function textureFormat(value) {
    switch (value) {
    case 1: return "rgba8unorm";
    case 2: return "bgra8unorm";
    case 3: return "r32uint";
    case 4: return "depth32float";
    case 5: return "rgba8uint";
    case 6: return "rgba8sint";
    case 7: return "depth24plus-stencil8";
    case 8: return "rgba8snorm";
    case 9: return "rgba16uint";
    case 10: return "rgba16sint";
    case 11: return "rgba16float";
    case 12: return "r32sint";
    case 13: return "r32float";
    case 14: return "rg32uint";
    case 15: return "rg32sint";
    case 16: return "rg32float";
    case 17: return "rgba32uint";
    case 18: return "rgba32sint";
    case 19: return "rgba32float";
    case 20: return "bc1-rgba-unorm";
    case 21: return "bc1-rgba-unorm-srgb";
    case 22: return "bc2-rgba-unorm";
    case 23: return "bc2-rgba-unorm-srgb";
    case 24: return "bc3-rgba-unorm";
    case 25: return "bc3-rgba-unorm-srgb";
    case 26: return "bc4-r-unorm";
    case 27: return "bc4-r-snorm";
    case 28: return "bc5-rg-unorm";
    case 29: return "bc5-rg-snorm";
    case 30: return "bc6h-rgb-ufloat";
    case 31: return "bc6h-rgb-float";
    case 32: return "bc7-rgba-unorm";
    case 33: return "bc7-rgba-unorm-srgb";
    case 34: return "etc2-rgb8unorm";
    case 35: return "etc2-rgb8unorm-srgb";
    case 36: return "etc2-rgb8a1unorm";
    case 37: return "etc2-rgb8a1unorm-srgb";
    case 38: return "etc2-rgba8unorm";
    case 39: return "etc2-rgba8unorm-srgb";
    case 40: return "eac-r11unorm";
    case 41: return "eac-r11snorm";
    case 42: return "eac-rg11unorm";
    case 43: return "eac-rg11snorm";
    case 44: return "astc-4x4-unorm";
    case 45: return "astc-4x4-unorm-srgb";
    case 46: return "astc-5x4-unorm";
    case 47: return "astc-5x4-unorm-srgb";
    case 48: return "astc-5x5-unorm";
    case 49: return "astc-5x5-unorm-srgb";
    case 50: return "astc-6x5-unorm";
    case 51: return "astc-6x5-unorm-srgb";
    case 52: return "astc-6x6-unorm";
    case 53: return "astc-6x6-unorm-srgb";
    case 54: return "astc-8x5-unorm";
    case 55: return "astc-8x5-unorm-srgb";
    case 56: return "astc-8x6-unorm";
    case 57: return "astc-8x6-unorm-srgb";
    case 58: return "astc-8x8-unorm";
    case 59: return "astc-8x8-unorm-srgb";
    case 60: return "astc-10x5-unorm";
    case 61: return "astc-10x5-unorm-srgb";
    case 62: return "astc-10x6-unorm";
    case 63: return "astc-10x6-unorm-srgb";
    case 64: return "astc-10x8-unorm";
    case 65: return "astc-10x8-unorm-srgb";
    case 66: return "astc-10x10-unorm";
    case 67: return "astc-10x10-unorm-srgb";
    case 68: return "astc-12x10-unorm";
    case 69: return "astc-12x10-unorm-srgb";
    case 70: return "astc-12x12-unorm";
    case 71: return "astc-12x12-unorm-srgb";
    case 86: return "r16float";
    case 87: return "rg16float";
    case 88: return "r16uint";
    case 89: return "r16sint";
    case 90: return "rg16uint";
    case 91: return "rg16sint";
    case 92: return "r16unorm";
    case 93: return "rg16unorm";
    case 94: return "rgba16unorm";
    case 95: return "r16snorm";
    case 96: return "rg16snorm";
    case 97: return "rgba16snorm";
    case 98: return "rgb10a2unorm";
    case 99: return "rgb10a2uint";
    case 100: return "rg11b10ufloat";
    case 101: return "rgba8unorm-srgb";
    case 102: return "bgra8unorm-srgb";
    case 103: return "rgb9e5ufloat";
    case 104: return "r8unorm";
    case 105: return "r8snorm";
    case 106: return "r8uint";
    case 107: return "r8sint";
    case 108: return "rg8unorm";
    case 109: return "rg8snorm";
    case 110: return "rg8uint";
    case 111: return "rg8sint";
    case 112: return "depth16unorm";
    case 113: return "depth24plus";
    case 114: return "depth32float-stencil8";
    case 115: return "stencil8";
    default: throw new Error("Unknown WebGPU texture format");
    }
}

function textureAspect(value) {
    const aspect = ["all", "depth-only", "stencil-only"][value];
    if (!aspect) throw new Error("Invalid WebGPU texture aspect");
    return aspect;
}

function bufferCopyAspect(texture, aspect) {
    if (aspect === "all") {
        if (texture.format === "depth16unorm" || texture.format === "depth32float") return "depth-only";
        if (texture.format === "stencil8") return "stencil-only";
    }
    return aspect;
}

function compareFunction(value) {
    const compare = ["never", "less", "equal", "less-equal", "greater", "not-equal", "greater-equal", "always"][value];
    if (!compare) throw new Error("Invalid WebGPU comparison function");
    return compare;
}

// Stable Swift VertexFormat IDs and their WebGPU names and byte sizes.
const vertexFormats = [
    null,
    ["float32", 4], ["float32x2", 8], ["float32x3", 12], ["float32x4", 16],
    ["uint32", 4], ["uint32x2", 8], ["uint32x3", 12], ["uint32x4", 16],
    ["sint32", 4], ["sint32x2", 8], ["sint32x3", 12], ["sint32x4", 16],
    ["float16", 2], ["float16x2", 4], ["float16x4", 8],
    ["uint8", 1], ["uint8x2", 2], ["uint8x4", 4],
    ["sint8", 1], ["sint8x2", 2], ["sint8x4", 4],
    ["unorm8", 1], ["unorm8x2", 2], ["unorm8x4", 4],
    ["snorm8", 1], ["snorm8x2", 2], ["snorm8x4", 4],
    ["uint16", 2], ["uint16x2", 4], ["uint16x4", 8],
    ["sint16", 2], ["sint16x2", 4], ["sint16x4", 8],
    ["unorm16", 2], ["unorm16x2", 4], ["unorm16x4", 8],
    ["snorm16", 2], ["snorm16x2", 4], ["snorm16x4", 8],
    ["unorm10-10-10-2", 4], ["unorm8x4-bgra", 4], ["snorm10-10-10-2", 4],
];

async function probeSnorm1010102VertexFormat(device) {
    const module = device.createShaderModule({ code: `
        @vertex fn vs(@location(0) value: vec4f) -> @builtin(position) vec4f { return value; }
        @fragment fn fs() -> @location(0) vec4f { return vec4f(0.0); }
    ` });
    try {
        await device.createRenderPipelineAsync({
            layout: "auto",
            vertex: { module, entryPoint: "vs", buffers: [{ arrayStride: 4,
                attributes: [{ format: "snorm10-10-10-2", offset: 0, shaderLocation: 0 }] }] },
            fragment: { module, entryPoint: "fs", targets: [{ format: "rgba8unorm" }] },
        });
        return true;
    } catch (error) {
        if (error instanceof TypeError || error.reason === "validation") return false;
        throw error;
    }
}

export async function openWebGPU(canvas, { deferCanvas = false, presentation } = {}) {
    let context = canvas?.getContext("webgpu");
    if (canvas && !context) throw new Error("Canvas cannot supply a WebGPU surface");
    const immersive = presentation?.xrCompatible === true;
    const compatible = immersive && await navigator.gpu?.requestAdapter({ xrCompatible: true }).catch(() => null);
    const adapter = compatible || await navigator.gpu?.requestAdapter();
    if (!adapter || adapter.info.isFallbackAdapter) throw new Error("No hardware WebGPU adapter available");
    const requiredFeatures = ["shader-f16", "indirect-first-instance", "clip-distances", "primitive-index", "depth-clip-control",
        "timestamp-query", "subgroups", "subgroup-size-control", "dual-source-blending", "texture-compression-bc", "texture-compression-etc2", "texture-compression-astc",
        "texture-compression-bc-sliced-3d", "texture-compression-astc-sliced-3d", "float32-filterable", "float32-blendable", "texture-formats-tier1", "texture-formats-tier2", "rg11b10ufloat-renderable", "depth32float-stencil8", "bgra8unorm-storage"]
        .filter(feature => adapter.features.has(feature));
    const requiredLimits = {
        maxComputeWorkgroupStorageSize: adapter.limits.maxComputeWorkgroupStorageSize,
        maxComputeInvocationsPerWorkgroup: adapter.limits.maxComputeInvocationsPerWorkgroup,
        maxComputeWorkgroupSizeX: adapter.limits.maxComputeWorkgroupSizeX,
        maxComputeWorkgroupSizeY: adapter.limits.maxComputeWorkgroupSizeY,
        maxComputeWorkgroupSizeZ: adapter.limits.maxComputeWorkgroupSizeZ,
        maxComputeWorkgroupsPerDimension: adapter.limits.maxComputeWorkgroupsPerDimension,
        maxVertexAttributes: adapter.limits.maxVertexAttributes,
        maxVertexBuffers: adapter.limits.maxVertexBuffers,
        maxVertexBufferArrayStride: adapter.limits.maxVertexBufferArrayStride,
        maxInterStageShaderVariables: adapter.limits.maxInterStageShaderVariables,
        maxColorAttachments: adapter.limits.maxColorAttachments,
        maxColorAttachmentBytesPerSample: adapter.limits.maxColorAttachmentBytesPerSample,
    };
    for (const name of ["maxBufferSize", "maxTextureDimension1D", "maxTextureDimension2D",
        "maxTextureDimension3D", "maxTextureArrayLayers", "maxBindGroups", "maxBindingsPerBindGroup",
        "maxDynamicUniformBuffersPerPipelineLayout", "maxDynamicStorageBuffersPerPipelineLayout",
        "maxSampledTexturesPerShaderStage", "maxSamplersPerShaderStage", "maxStorageBuffersPerShaderStage",
        "maxStorageTexturesPerShaderStage", "maxUniformBuffersPerShaderStage", "maxUniformBufferBindingSize",
        "maxStorageBufferBindingSize"]) {
        if (adapter.limits[name] !== undefined) requiredLimits[name] = adapter.limits[name];
    }
    if (navigator.gpu.wgslLanguageFeatures?.has("immediate_address_space") &&
        adapter.limits.maxImmediateSize !== undefined) {
        requiredLimits.maxImmediateSize = adapter.limits.maxImmediateSize;
    }
    if (adapter.limits.maxBindGroupsPlusVertexBuffers !== undefined) {
        requiredLimits.maxBindGroupsPlusVertexBuffers = adapter.limits.maxBindGroupsPlusVertexBuffers;
    }
    const device = await adapter.requestDevice({ requiredFeatures, requiredLimits });
    let sampledTextureLimit;
    try { sampledTextureLimit = sampledTextureLimitFromDevice(device); }
    catch (error) { device.destroy(); throw error; }
    let supportsVertexFormatSnorm1010102;
    try {
        supportsVertexFormatSnorm1010102 = await probeSnorm1010102VertexFormat(device);
    } catch (error) {
        device.destroy();
        throw error;
    }
    const indirectFirstInstance = device.features.has("indirect-first-instance");
    const buffers = new Map();
    const pendingBufferAllocations = new Map();
    const pendingResourceAllocations = new Map();
    const mappings = new Map();
    const pendingMappings = new Map();
    const stagedSubmissions = new Map();
    const querySets = new Map();
    const textures = new Map();
    const externalTextures = new Map();
    const videoFrames = new Map();
    let nextVideoFrame = 0n;
    const textureViews = new Map();
    const viewParents = new WeakMap();
    const samplers = new Map();
    const pipelines = new Map();
    const renderPipelines = new Map();
    let indirectDrawValidator;
    let timestampMarkerPipeline;
    let submissions = 0;
    let presentedFrames = 0;
    let nextCapture;
    let pendingPresentations = 0;
    let configuredFormat;
    let ownsConfiguration = false;
    let closed = false;
    let lost;
    device.lost.then(info => { lost = info.message || info.reason; });

    let submissionLookups;
    function lookup(map, id) {
        const resource = map.get(id);
        if (!resource) throw new Error(`Unknown browser resource ${id}`);
        submissionLookups?.push([map, id, resource]);
        return resource;
    }

    function optionalResource(map, id) {
        return map.has(id) ? lookup(map, id) : undefined;
    }

    function lookupView(id) {
        const view = optionalResource(textureViews, id);
        const parent = view && viewParents.get(view);
        if (parent && submissionLookups) submissionLookups.push([textures, parent.id, parent.texture]);
        return view;
    }

    function registerVideoFrame(frame) {
        if (closed || typeof VideoFrame !== "function" || !(frame instanceof VideoFrame) ||
            frame.codedWidth === 0 || nextVideoFrame === 0xffffffffffffffffn) {
            throw new TypeError("Expected a live VideoFrame and an open WebGPU host");
        }
        const token = ++nextVideoFrame;
        videoFrames.set(token, frame);
        return token;
    }

    function mappedRange(id, offset, length, writable) {
        const mapping = lookup(mappings, id);
        const start = offset - mapping.offset;
        if (start < 0 || start > mapping.bytes.length || length > mapping.bytes.length - start ||
            (writable && !mapping.writable)) {
            throw Object.assign(new Error("Invalid browser mapped buffer range or access"), { status: 1 });
        }
        return mapping.bytes.subarray(start, start + length);
    }

    let errorScopeQueue = Promise.resolve();
    async function withErrors(operation, discard = undefined, onEncoded = undefined) {
        // Error scopes form a device-wide stack, so overlapping asynchronous
        // operations must not pop one another's scopes.
        const previous = errorScopeQueue;
        let release;
        errorScopeQueue = new Promise(resolve => { release = resolve; });
        await previous;
        try {
            if (closed) throw Object.assign(new Error("WebGPU host closed"), { status: 3 });
            for (const filter of ["internal", "out-of-memory", "validation"]) device.pushErrorScope(filter);
            let result;
            try {
                try {
                    result = await operation();
                } finally {
                    const pops = Promise.all([device.popErrorScope(), device.popErrorScope(), device.popErrorScope()]);
                    if (onEncoded && result !== undefined) {
                        // Once the pops have been issued, this packet's scopes no longer
                        // occupy the device stack. Their results still belong to this packet.
                        release();
                        onEncoded();
                    }
                    const errors = await pops;
                    if (closed) throw Object.assign(new Error("WebGPU host closed"), { status: 3 });
                    if (lost) throw Object.assign(new Error(lost), { status: 3 });
                    const error = errors.find(Boolean);
                    if (error) {
                        const status = error instanceof GPUValidationError ? 1 : error instanceof GPUOutOfMemoryError ? 2 : 5;
                        throw Object.assign(new Error(error.message), { status });
                    }
                }
                return result;
            } catch (error) {
                if (result !== undefined) discard?.(result);
                throw error;
            }
        } finally {
            release();
        }
    }

    function adopt(resource) {
        // A close can run after withErrors resolves but before its caller resumes.
        if (closed || lost) {
            resource.destroy?.();
            throw Object.assign(new Error(lost || "WebGPU host closed"), { status: 3 });
        }
        return resource;
    }

    let multisampledFloat32Mask = 0;
    try {
        for (const [index, format] of ["r32float", "rg32float", "rgba32float"].entries()) {
            try {
                const texture = await withErrors(() => device.createTexture({
                    size: [1, 1], format, sampleCount: 4,
                    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
                }), resource => resource.destroy());
                texture.destroy();
                multisampledFloat32Mask |= 1 << index;
            } catch (error) {
                if (error.status !== 1) throw error;
            }
        }
    } catch (error) {
        device.destroy();
        throw error;
    }

    function bindingGroups(packet, readEntry, groups = new Map()) {
        for (const [group, entry] of packet.list(() => [packet.word(), readEntry()])) {
            if (group >= device.limits.maxBindGroups) throw new Error("Invalid WebGPU bind group index");
            if (!groups.has(group)) groups.set(group, []);
            groups.get(group).push(entry);
        }
        return groups;
    }

    function pipelineLayout(groups, immediateSize = 0) {
        const length = Math.max(-1, ...groups.keys()) + 1;
        const bindGroupLayouts = Array.from({ length }, (_, group) =>
            device.createBindGroupLayout({ entries: groups.get(group) ?? [] }));
        return device.createPipelineLayout(immediateSize ? { bindGroupLayouts, immediateSize } : { bindGroupLayouts });
    }

    function decodeBufferBindings(packet) {
        return bindingGroups(packet, () => {
            const binding = packet.word();
            const buffer = lookup(buffers, packet.id());
            const offset = packet.size();
            const size = packet.word() ? packet.size() : undefined;
            return { binding, resource: { buffer, offset, size } };
        });
    }

    function decodeResourceBindings(packet) {
        const groups = decodeBufferBindings(packet);
        bindingGroups(packet, () => {
            const binding = packet.word();
            const id = packet.id();
            const external = optionalResource(externalTextures, id);
            if (external) return { binding, resource: external.texture };
            const view = lookupView(id);
            return view ? { binding, resource: view } : { binding, texture: lookup(textures, id) };
        }, groups);
        return bindingGroups(packet, () => {
            const binding = packet.word();
            return { binding, resource: lookup(samplers, packet.id()) };
        }, groups);
    }

    function sampledTextureLayout(binding, visibility, type, multisampled, dimension) {
        const sampleType = [multisampled ? "unfilterable-float" : "float", "depth", "sint", "uint", "unfilterable-float"][type];
        if (!sampleType) throw new Error("Invalid WebGPU texture sample type");
        const viewDimension = ["2d", "2d-array", "cube", "cube-array", "3d", "1d"][dimension];
        if (!viewDimension) throw new Error("Invalid sampled texture view dimension");
        return { binding, visibility, texture: { sampleType, viewDimension, multisampled } };
    }

    function decodeStorageTextureLayout(packet, binding, visibility) {
        const format = textureFormat(packet.word());
        const access = [undefined, "read-only", "write-only", "read-write"][packet.word()];
        if (!access) throw new Error("Invalid WebGPU storage texture access");
        const viewDimension = ["2d", "2d-array", undefined, undefined, "3d", "1d"][packet.word()];
        if (!viewDimension) throw new Error("Invalid storage texture view dimension");
        return { binding, visibility, storageTexture: { access, format, viewDimension } };
    }

    function samplerLayout(binding, visibility, samplerType) {
        const type = ["filtering", "comparison", "non-filtering"][samplerType];
        if (!type) throw new Error(`Invalid sampler binding type ${samplerType}`);
        return { binding, visibility, sampler: { type } };
    }

    function bindResources(pass, pipeline, bindings, previousBindings) {
        for (const [group, resources] of bindings) {
            const previous = previousBindings?.get(group);
            if (previous?.length === resources.length && resources.every((entry, i) => {
                const other = previous[i], a = entry.resource, b = other.resource;
                return entry.binding === other.binding && entry.texture === other.texture &&
                    (a === b || (a?.buffer && a.buffer === b?.buffer && a.offset === b.offset && a.size === b.size));
            })) continue;
            const layout = pipeline.getBindGroupLayout(group);
            const entries = resources.map(entry => entry.texture
                ? { binding: entry.binding, resource: entry.texture.createView() }
                : entry);
            pass.setBindGroup(group, device.createBindGroup({ layout, entries }));
        }
    }

    function publish(map, id, resource, value = resource) {
        adopt(resource);
        if (map.has(id)) {
            resource.destroy?.();
            throw new Error("Duplicate WebGPU resource");
        }
        map.set(id, value);
    }

    async function createPublished(map, id, operation, value = resource => resource, validate = () => {}) {
        let byID = pendingResourceAllocations.get(map);
        if (!byID) pendingResourceAllocations.set(map, byID = new Map());
        let allocations = byID.get(id);
        if (!allocations) byID.set(id, allocations = new Set());
        const allocation = { cancelled: false };
        allocations.add(allocation);
        let resource;
        try {
            resource = await withErrors(() => { validate(); return operation(); }, resource => resource.destroy?.());
        } finally {
            allocations.delete(allocation);
            if (!allocations.size) byID.delete(id);
            if (!byID.size) pendingResourceAllocations.delete(map);
        }
        if (allocation.cancelled) {
            resource.destroy?.();
            throw Object.assign(new Error("Browser resource released during allocation"), { status: 1 });
        }
        try { validate(); } catch (error) { resource.destroy?.(); throw error; }
        publish(map, id, resource, value(resource));
    }

    function cancelResourceAllocations(map, id) {
        for (const allocation of pendingResourceAllocations.get(map)?.get(id) ?? []) allocation.cancelled = true;
    }

    async function allocatePipeline(packet) {
        const id = packet.id();
        const entryPoint = packet.string();
        const code = packet.string();
        const immediateSize = packet.word();
        const groups = bindingGroups(packet, () => {
            const binding = packet.word();
            const minBindingSize = packet.size();
            const code = packet.word();
            if (code === 3) return sampledTextureLayout(binding, GPUShaderStage.COMPUTE, packet.word(), packet.word() !== 0, packet.word());
            if (code === 4) return samplerLayout(binding, GPUShaderStage.COMPUTE, packet.word());
            if (code === 5) return decodeStorageTextureLayout(packet, binding, GPUShaderStage.COMPUTE);
            if (code === 6) return { binding, visibility: GPUShaderStage.COMPUTE, externalTexture: {} };
            const type = ["storage", "read-only-storage", "uniform"][code];
            if (!type) throw new Error("Invalid WebGPU compute binding type");
            return { binding, visibility: GPUShaderStage.COMPUTE, buffer: { type, minBindingSize } };
        });
        packet.done();
        if (pipelines.has(id)) throw new Error("Duplicate WebGPU pipeline");
        await createPublished(pipelines, id, async () => {
            return await device.createComputePipelineAsync({
                layout: pipelineLayout(groups, immediateSize),
                compute: { module: device.createShaderModule({ code }), entryPoint },
            });
        });
    }

    function blendComponent(packet) {
        const operations = ["add", "subtract", "reverse-subtract", "min", "max"];
        const factors = ["zero", "one", "src", "one-minus-src", "dst", "one-minus-dst",
            "src-alpha", "one-minus-src-alpha", "dst-alpha", "one-minus-dst-alpha",
            "src-alpha-saturated", "constant", "one-minus-constant",
            "src1", "one-minus-src1", "src1-alpha", "one-minus-src1-alpha"];
        const operation = operations[packet.word()];
        const srcFactor = factors[packet.word()];
        const dstFactor = factors[packet.word()];
        if (!operation || !srcFactor || !dstFactor) throw new Error("Invalid WebGPU blend component");
        return { operation, srcFactor, dstFactor };
    }

    function colorSlots(packet, read) {
        const colors = [];
        for (const [location, value] of packet.list(() => [packet.word(), read()])) {
            if (location >= device.limits.maxColorAttachments || colors[location]) throw new Error("Invalid WebGPU color attachment location");
            while (colors.length <= location) colors.push(null);
            colors[location] = value;
        }
        return colors;
    }

    function stencilFace(packet) {
        const ops = ["keep", "zero", "replace", "invert", "increment-clamp", "decrement-clamp", "increment-wrap", "decrement-wrap"];
        const compare = compareFunction(packet.word());
        const failOp = ops[packet.word()];
        const depthFailOp = ops[packet.word()];
        const passOp = ops[packet.word()];
        if (!failOp || !depthFailOp || !passOp) throw new Error("Invalid WebGPU stencil operation");
        return { compare, failOp, depthFailOp, passOp };
    }

    async function allocateRenderPipeline(packet) {
        const id = packet.id();
        const immediateSize = packet.word();
        const sampleCount = packet.word();
        const mask = packet.word();
        const alphaToCoverageEnabled = packet.word() !== 0;
        const targets = colorSlots(packet, () => {
            const format = textureFormat(packet.word());
            const writeMask = packet.word();
            const blend = packet.word() ? { color: blendComponent(packet), alpha: blendComponent(packet) } : undefined;
            return { format, writeMask, blend };
        });
        const frontFace = ["ccw", "cw"][packet.word()];
        const cullMode = ["none", "front", "back"][packet.word()];
        const topology = ["point-list", "line-list", "line-strip", "triangle-list", "triangle-strip"][packet.word()];
        const indexFormat = packet.word();
        const unclippedDepth = packet.word() !== 0;
        if (!frontFace || !cullMode || !topology || ![0, 2, 4].includes(indexFormat)) {
            throw new Error("Invalid WebGPU primitive state");
        }
        const stripIndexFormat = indexFormat === 0 ? undefined : indexFormat === 2 ? "uint16" : "uint32";
        const vertex = { entryPoint: packet.string(), code: packet.string() };
        let fragment = packet.word() ? { entryPoint: packet.string(), code: packet.string() } : undefined;
        const activeSamples = (1 << sampleCount) - 1;
        if (!fragment && (mask & activeSamples) !== activeSamples) {
            // Some WebGPU implementations ignore the pipeline mask when the fragment state is absent.
            fragment = { entryPoint: "saga_coverage", code: "@fragment fn saga_coverage() {}" };
        }
        const fetchLayouts = [];
        const vertexBuffers = packet.list(() => {
            const arrayStride = packet.word();
            const step = packet.word();
            if (step !== 0 && step !== 1) throw new Error("Unknown WebGPU vertex step mode");
            const stepMode = step === 0 ? "vertex" : "instance";
            let attributeEnd = 0;
            const attributes = packet.list(() => {
                const shaderLocation = packet.word();
                const offset = packet.word();
                const entry = vertexFormats[packet.word()];
                if (!entry) throw new Error("Unknown WebGPU vertex format");
                const [format, byteSize] = entry;
                attributeEnd = Math.max(attributeEnd, offset + byteSize);
                return { shaderLocation, offset, format };
            });
            fetchLayouts.push({ arrayStride, stepMode, attributeEnd });
            return webVertexBufferLayout(arrayStride, stepMode, attributes);
        });
        const groups = bindingGroups(packet, () => {
            const binding = packet.word();
            const minBindingSize = packet.size();
            const visibility = packet.word();
            return { binding, visibility, buffer: { type: "uniform", minBindingSize } };
        });
        bindingGroups(packet, () => {
            const binding = packet.word();
            const minBindingSize = packet.size();
            const visibility = packet.word();
            const type = packet.word() ? "read-only-storage" : "storage";
            return { binding, visibility, buffer: { type, minBindingSize } };
        }, groups);
        bindingGroups(packet, () => sampledTextureLayout(packet.word(), packet.word(), packet.word(), packet.word() !== 0, packet.word()), groups);
        bindingGroups(packet, () => decodeStorageTextureLayout(packet, packet.word(), packet.word()), groups);
        bindingGroups(packet, () => samplerLayout(packet.word(), packet.word(), packet.word()), groups);
        bindingGroups(packet, () => ({ binding: packet.word(), visibility: packet.word(), externalTexture: {} }), groups);
        let depthStencil;
        if (packet.word()) {
            const format = textureFormat(packet.word());
            const depthCompare = compareFunction(packet.word());
            const depthWriteEnabled = packet.word() !== 0;
            const depthBias = packet.word() | 0;
            const depthBiasSlopeScale = packet.float();
            const depthBiasClamp = packet.float();
            depthStencil = format === "stencil8" ? { format } :
                { format, depthCompare, depthWriteEnabled, depthBias, depthBiasSlopeScale, depthBiasClamp };
            if (packet.word()) {
                depthStencil.stencilReadMask = packet.word();
                depthStencil.stencilWriteMask = packet.word();
                depthStencil.stencilFront = stencilFace(packet);
                depthStencil.stencilBack = stencilFace(packet);
            }
        }
        packet.done();
        if (renderPipelines.has(id)) throw new Error("Duplicate WebGPU render pipeline");
        const unsafePassBindings = [...groups.values()].some(entries => entries.some(entry =>
            entry.buffer?.type === "storage" || entry.storageTexture || entry.externalTexture));
        await createPublished(renderPipelines, id, () => device.createRenderPipelineAsync({
            layout: groups.size || immediateSize ? pipelineLayout(groups, immediateSize) : "auto",
            depthStencil,
            multisample: { count: sampleCount, mask, alphaToCoverageEnabled },
            primitive: { frontFace, cullMode, topology, stripIndexFormat, unclippedDepth },
            vertex: { entryPoint: vertex.entryPoint, module: device.createShaderModule({ code: vertex.code }),
                buffers: vertexBuffers },
            fragment: fragment ? {
                entryPoint: fragment.entryPoint, module: device.createShaderModule({ code: fragment.code }),
                targets,
            } : undefined,
        }), pipeline => ({ pipeline, fetchLayouts, unsafePassBindings }));
    }

    function decodeRender(packet, indexed, indirect) {
        const { pipeline, fetchLayouts, unsafePassBindings } = lookup(renderPipelines, packet.id());
        const immediates = packet.take(packet.word() * 4);
        const render = { type: "render", pipeline, fetchLayouts, unsafePassBindings, indirect, immediates };
        if (!indirect) {
            render.count = packet.word();
            render.firstVertex = packet.word();
            render.instanceCount = packet.word();
            render.firstInstance = packet.word();
        }
        render.blendConstant = [packet.float(), packet.float(), packet.float(), packet.float()];
        if (packet.word()) render.viewport = Array.from({ length: 6 }, () => packet.float());
        if (packet.word()) render.scissor = Array.from({ length: 4 }, () => packet.word());
        render.vertexBuffers = packet.list(() => ({ slot: packet.word(), buffer: lookup(buffers, packet.id()), offset: packet.size() }));
        render.bindings = decodeResourceBindings(packet);
        function readStoreOp() {
            const action = packet.word();
            if (action > 1) throw new Error("Invalid WebGPU attachment store action");
            return action === 0 ? "store" : "discard";
        }
        if (packet.word()) {
            const depthId = packet.id();
            const depthView = lookupView(depthId);
            const mipLevel = packet.word();
            const load = packet.word();
            if (load > 3) throw new Error("Invalid WebGPU depth load action");
            render.depth = {
                view: depthView, texture: depthView ? undefined : lookup(textures, depthId), mipLevel,
                depthReadOnly: load === 2,
                depthLoadOp: load >= 2 ? undefined : load === 1 ? "clear" : "load",
                depthClearValue: load === 1 ? packet.float() : undefined,
            };
            const depthStoreOp = readStoreOp();
            render.depth.depthStoreOp = load < 2 ? depthStoreOp : undefined;
            if (packet.word()) {
                render.depth.stencilReference = packet.word();
                const stencilLoad = packet.word();
                if (stencilLoad > 2) throw new Error("Invalid WebGPU stencil load action");
                render.depth.stencilReadOnly = stencilLoad === 2;
                render.depth.stencilLoadOp = stencilLoad === 2 ? undefined : stencilLoad === 1 ? "clear" : "load";
                render.depth.stencilClearValue = stencilLoad === 1 ? packet.word() & 0xff : undefined;
                const stencilStoreOp = readStoreOp();
                render.depth.stencilStoreOp = stencilLoad < 2 ? stencilStoreOp : undefined;
            }
        }
        function colorView() {
            const id = packet.id();
            const view = lookupView(id);
            const mipLevel = packet.word();
            return { view, texture: view ? undefined : lookup(textures, id), mipLevel };
        }
        render.colors = colorSlots(packet, () => {
            const target = colorView();
            const depthSlice = packet.word() ? packet.word() : undefined;
            const load = packet.word();
            if (load !== 0 && load !== 1) throw new Error("Invalid WebGPU color load action");
            const clearValue = load ? [packet.float(), packet.float(), packet.float(), packet.float()] : undefined;
            const storeOp = readStoreOp();
            const resolve = packet.word() ? colorView() : undefined;
            return { target, depthSlice, loadOp: load ? "clear" : "load", storeOp, clearValue, resolve };
        });
        if (indexed) {
            const buffer = lookup(buffers, packet.id());
            const format = packet.word();
            if (format !== 2 && format !== 4) throw new Error("Unknown WebGPU index format");
            const offset = packet.size();
            const size = packet.word() ? packet.size() : undefined;
            render.index = { buffer, format: format === 2 ? "uint16" : "uint32", offset, size };
            if (!indirect) {
                render.index.first = packet.word();
                render.index.baseVertex = packet.word() | 0;
            }
        }
        return render;
    }

    function decodeCommand(packet, wrapperDepth = 0) {
        switch (packet.word()) {
        case 1: return { type: "write", buffer: lookup(buffers, packet.id()),
            offset: packet.size(), bytes: packet.take(packet.word() * 4) };
        case 2: {
            const pipeline = lookup(pipelines, packet.id());
            const groups = [packet.word(), packet.word(), packet.word()];
            const bindings = decodeResourceBindings(packet);
            const immediates = packet.take(packet.word() * 4);
            return { type: "dispatch", pipeline, groups, bindings, immediates };
        }
        case 3: {
            const source = lookup(buffers, packet.id());
            const sourceOffset = packet.size();
            const destination = lookup(buffers, packet.id());
            const destinationOffset = packet.size();
            const size = packet.word() ? packet.size() : source.size - sourceOffset;
            return { type: "copy", source, sourceOffset, destination, destinationOffset, size };
        }
        case 4: return { type: "read", buffer: lookup(buffers, packet.id()), size: packet.size() };
        case 5: return decodeRender(packet, false);
        case 6: {
            const command = { type: "copyTexture", source: lookup(textures, packet.id()),
                destination: lookup(buffers, packet.id()), bytesPerRow: packet.word(), mipLevel: packet.word(),
                aspect: textureAspect(packet.word()), offset: packet.size(), z: packet.word(), depth: packet.word() };
            command.rowsPerImage = packet.word() ? packet.word() : undefined;
            return command;
        }
        case 7: return decodeRender(packet, true);
        case 8: {
            const source = lookup(buffers, packet.id());
            const destination = lookup(textures, packet.id());
            const offset = packet.size();
            const bytesPerRow = packet.word() ? packet.word() : undefined;
            const rowsPerImage = packet.word() ? packet.word() : undefined;
            const origin = [packet.word(), packet.word(), packet.word()];
            const size = [packet.word(), packet.word(), packet.word()];
            return { type: "uploadTexture", source, destination, offset, bytesPerRow, rowsPerImage, origin, size,
                mipLevel: packet.word(), aspect: bufferCopyAspect(destination, textureAspect(packet.word())) };
        }
        case 9: {
            const source = lookup(textures, packet.id());
            const destination = lookup(textures, packet.id());
            const src = { texture: source, origin: [packet.word(), packet.word(), packet.word()], mipLevel: packet.word() };
            const dst = { texture: destination, origin: [packet.word(), packet.word(), packet.word()], mipLevel: packet.word() };
            return { type: "copyTextureRegion", src, dst, size: [packet.word(), packet.word(), packet.word()] };
        }
        case 10: {
            const pipeline = lookup(pipelines, packet.id());
            const indirect = { buffer: lookup(buffers, packet.id()), offset: packet.size() };
            const bindings = decodeResourceBindings(packet);
            const immediates = packet.take(packet.word() * 4);
            return { type: "dispatch", pipeline, indirect, bindings, immediates };
        }
        case 11: {
            const indirect = { buffer: lookup(buffers, packet.id()), offset: packet.size() };
            return decodeRender(packet, packet.word() !== 0, indirect);
        }
        case 12: {
            if (wrapperDepth >= 2) throw new Error("Invalid query pass nesting");
            const querySet = lookup(querySets, packet.id());
            const beginning = packet.word();
            const end = packet.word();
            const command = decodeCommand(packet, wrapperDepth + 1);
            if (command.timestampWrites || (command.type !== "dispatch" && command.type !== "render")) {
                throw new Error("Timestamp writes require a compute or render pass");
            }
            command.timestampWrites = {
                querySet, beginningOfPassWriteIndex: beginning === 0xffffffff ? undefined : beginning,
                endOfPassWriteIndex: end === 0xffffffff ? undefined : end,
            };
            return command;
        }
        case 13: return { type: "resolveQuerySet", querySet: lookup(querySets, packet.id()),
            first: packet.word(), count: packet.word(), destination: lookup(buffers, packet.id()), offset: packet.size() };
        case 14: {
            if (wrapperDepth >= 2) throw new Error("Invalid query pass nesting");
            const querySet = lookup(querySets, packet.id());
            const index = packet.word();
            const command = decodeCommand(packet, wrapperDepth + 1);
            if (command.type !== "render" || command.occlusion) {
                throw new Error("An occlusion query requires a render pass");
            }
            command.occlusion = { querySet, index };
            return command;
        }
        case 15: return { type: "write", buffer: lookup(buffers, packet.id()),
            offset: packet.size(), bytes: packet.take(packet.word()) };
        case 16: {
            const buffer = lookup(buffers, packet.id());
            const offset = packet.size();
            const size = packet.word() ? packet.size() : buffer.size - offset;
            return { type: "clearBuffer", buffer, offset, size };
        }
        case 17: {
            const texture = lookup(textures, packet.id());
            const mipLevel = packet.word();
            const aspect = bufferCopyAspect(texture, textureAspect(packet.word()));
            const origin = [packet.word(), packet.word(), packet.word()];
            const size = [packet.word(), packet.word(), packet.word()];
            const bytesPerRow = packet.word() ? packet.word() : undefined;
            const rowsPerImage = packet.word() ? packet.word() : undefined;
            return { type: "writeTexture", destination: { texture, mipLevel, aspect, origin },
                size, layout: { bytesPerRow, rowsPerImage }, bytes: packet.take(packet.word()) };
        }
        case 18: {
            const source = lookup(textures, packet.id());
            const destination = lookup(buffers, packet.id());
            const offset = packet.size();
            const bytesPerRow = packet.word() ? packet.word() : undefined;
            const rowsPerImage = packet.word() ? packet.word() : undefined;
            const origin = [packet.word(), packet.word(), packet.word()];
            const size = [packet.word(), packet.word(), packet.word()];
            const mipLevel = packet.word();
            const aspect = bufferCopyAspect(source, textureAspect(packet.word()));
            return { type: "copyTextureRegionToBuffer", source, destination, offset, bytesPerRow,
                rowsPerImage, origin, size, mipLevel, aspect };
        }
        default: throw new Error("Unknown WebGPU command");
        }
    }

    // Validate before drawing so GPU-authored ranges behave like wgpu even when
    // the browser's native vertex fetch substitutes an in-range attribute.
    function validateIndirectDraw(encoder, command, staging) {
        if (!indirectDrawValidator) {
            const module = device.createShaderModule({ code: `
                struct DrawArguments {
                    words: array<u32, 5>,
                    lastElement: u32,
                    lastInstance: u32,
                    flags: u32,
                    hasCapacity: u32,
                }
                @group(0) @binding(0) var<storage, read_write> args: DrawArguments;
                fn fits(first: u32, count: u32, last: u32) -> bool {
                    return count != 0u && first <= last && count - 1u <= last - first;
                }
                @compute @workgroup_size(1) fn validate_draw() {
                    let firstInstance = args.words[3u + (args.flags & 1u)];
                    let supportsFirstInstance = (args.flags & 2u) != 0u;
                    if args.hasCapacity == 0u || (!supportsFirstInstance && firstInstance != 0u) ||
                        !fits(args.words[2], args.words[0], args.lastElement) ||
                        !fits(firstInstance, args.words[1], args.lastInstance) {
                        args.words = array<u32, 5>();
                    }
                }
            ` });
            indirectDrawValidator = device.createComputePipeline({
                layout: "auto", compute: { module, entryPoint: "validate_draw" },
            });
        }
        const maximumCapacity = 2 ** 32;
        const { vertices, instances } = indirectVertexCapacities(command.fetchLayouts, command.vertexBuffers);
        const index = command.index;
        const indexCount = index ? Math.floor((index.size ?? (index.buffer.size - index.offset)) /
            (index.format === "uint16" ? 2 : 4)) : vertices;
        const count = Math.min(maximumCapacity, indexCount);
        const flags = Number(Boolean(index)) + 2 * Number(indirectFirstInstance);
        const args = device.createBuffer({
            size: 36, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.INDIRECT, mappedAtCreation: true,
        });
        staging.push(args);
        // The first five words are reserved for the indirect command. The rest hold bounds.
        new Uint32Array(args.getMappedRange()).set([
            Math.max(0, count - 1), Math.max(0, instances - 1), flags,
            Number(indirectDrawHasCapacity({ indexed: Boolean(index), vertices, instances, count })),
        ], 5);
        args.unmap();
        encoder.copyBufferToBuffer(command.indirect.buffer, command.indirect.offset, args, 0, index ? 20 : 16);
        const pass = encoder.beginComputePass();
        pass.setPipeline(indirectDrawValidator);
        pass.setBindGroup(0, device.createBindGroup({
            layout: indirectDrawValidator.getBindGroupLayout(0),
            entries: [{ binding: 0, resource: { buffer: args } }],
        }));
        pass.dispatchWorkgroups(1);
        pass.end();
        return args;
    }

    function encodeTimestampWork(pass, staging) {
        if (!timestampMarkerPipeline) {
            const module = device.createShaderModule({ code: `
                @group(0) @binding(0) var<storage, read_write> scratch: u32;
                @compute @workgroup_size(1) fn mark() { scratch = 1u; }
            ` });
            timestampMarkerPipeline = device.createComputePipeline({
                layout: "auto", compute: { module, entryPoint: "mark" },
            });
        }
        const scratch = device.createBuffer({ size: 4, usage: GPUBufferUsage.STORAGE });
        staging.push(scratch);
        pass.setPipeline(timestampMarkerPipeline);
        pass.setBindGroup(0, device.createBindGroup({
            layout: timestampMarkerPipeline.getBindGroupLayout(0),
            entries: [{ binding: 0, resource: { buffer: scratch } }],
        }));
        pass.dispatchWorkgroups(1);
    }

    function encodeTimestampMarker(encoder, timestampWrites, staging) {
        const pass = encoder.beginComputePass({ timestampWrites });
        encodeTimestampWork(pass, staging);
        pass.end();
    }

    const retirements = groupSubmissionRetirements(device.queue, callback => setTimeout(callback, 0), 8);
    let inFlightGroupedPackets = 0;

    async function submit(packet, onSubmitted) {
        const references = [];
        let commands;
        submissionLookups = references;
        try {
            commands = packet.list(() => decodeCommand(packet));
            packet.done();
        } finally {
            submissionLookups = undefined;
        }
        // Readback and immediate queue writes have their own ordering boundaries.
        const canPipeline = typeof onSubmitted === "function" && commands.length > 0 &&
            !commands.some(command => command.type === "read" || command.type === "writeTexture");
        let retirement;
        const length = commands.reduce((size, command) => size + (command.type === "read" ? command.size + 4 : 0), 4);
        if (length > limit) throw Object.assign(new Error("WebGPU readback exceeds bridge limit"), { status: 1 });
        const reply = new Uint8Array(length);
        const header = new DataView(reply.buffer);
        const staging = [];
        let readCount = 0;
        let offset = 4;
        let encoder;
        const getEncoder = () => (encoder ??= device.createCommandEncoder());
        function flush() {
            if (!encoder) return;
            device.queue.submit([encoder.finish()]);
            encoder = undefined;
        }

        try {
            await withErrors(async () => {
                const validateReferences = () => {
                    for (const [map, id, resource] of references) {
                        if (map.get(id) !== resource) {
                            throw Object.assign(new Error("Browser resource released during queued submission"), { status: 1 });
                        }
                        if (map === externalTextures && resource.frame.codedWidth === 0) {
                            throw Object.assign(new Error("VideoFrame closed during queued submission"), { status: 1 });
                        }
                    }
                };
                validateReferences();
                for (let commandIndex = 0; commandIndex < commands.length; commandIndex++) {
                    const command = commands[commandIndex];
                    switch (command.type) {
                    case "write": {
                        if (!command.bytes.length) break;
                        const upload = device.createBuffer({
                            size: command.bytes.length, usage: GPUBufferUsage.COPY_SRC, mappedAtCreation: true,
                        });
                        staging.push(upload);
                        new Uint8Array(upload.getMappedRange()).set(command.bytes);
                        upload.unmap();
                        getEncoder().copyBufferToBuffer(upload, 0, command.buffer, command.offset, command.bytes.length);
                        break;
                    }
                    case "dispatch": {
                        if (command.groups?.includes(0)) {
                            if (command.timestampWrites) encodeTimestampMarker(getEncoder(), command.timestampWrites, staging);
                            break;
                        }
                        const pass = getEncoder().beginComputePass({ timestampWrites: command.timestampWrites });
                        if (command.indirect && command.timestampWrites) encodeTimestampWork(pass, staging);
                        pass.setPipeline(command.pipeline);
                        bindResources(pass, command.pipeline, command.bindings);
                        if (command.immediates.length) pass.setImmediates(0, command.immediates);
                        if (command.indirect) {
                            pass.dispatchWorkgroupsIndirect(command.indirect.buffer, command.indirect.offset);
                        } else {
                            pass.dispatchWorkgroups(...command.groups);
                        }
                        pass.end();
                        break;
                    }
                    case "copy":
                        if (command.size) {
                            getEncoder().copyBufferToBuffer(command.source, command.sourceOffset,
                                command.destination, command.destinationOffset, command.size);
                        }
                        break;
                    case "clearBuffer":
                        if (command.size) getEncoder().clearBuffer(command.buffer, command.offset, command.size);
                        break;
                    case "resolveQuerySet":
                        if (command.count) {
                            getEncoder().resolveQuerySet(command.querySet, command.first, command.count, command.destination, command.offset);
                        }
                        break;
                    case "render": {
                        const indirect = command.indirect && validateIndirectDraw(getEncoder(), command, staging);
                        const depth = command.depth;
                        const depthStencilAttachment = depth ? {
                            view: depth.view ?? depth.texture.createView({ baseMipLevel: depth.mipLevel, mipLevelCount: 1 }),
                            depthReadOnly: depth.depthReadOnly, stencilReadOnly: depth.stencilReadOnly,
                            depthLoadOp: depth.depthLoadOp, depthClearValue: depth.depthClearValue,
                            depthStoreOp: depth.depthStoreOp,
                            stencilLoadOp: depth.stencilLoadOp, stencilClearValue: depth.stencilClearValue,
                            stencilStoreOp: depth.stencilStoreOp,
                        } : undefined;
                        const view = attachment => attachment.view ?? attachment.texture.createView({
                            baseMipLevel: attachment.mipLevel, mipLevelCount: 1,
                        });
                        const colorAttachments = command.colors.map(color => color ? {
                            view: view(color.target), resolveTarget: color.resolve ? view(color.resolve) : undefined,
                            depthSlice: color.depthSlice,
                            loadOp: color.loadOp, storeOp: color.storeOp, clearValue: color.clearValue,
                        } : null);
                        const timestampWrites = command.timestampWrites;
                        const empty = !command.indirect && (!command.count || !command.instanceCount ||
                            command.scissor?.slice(2).includes(0));
                        if (empty && timestampWrites?.beginningOfPassWriteIndex !== undefined) {
                            encodeTimestampMarker(getEncoder(), {
                                querySet: timestampWrites.querySet,
                                beginningOfPassWriteIndex: timestampWrites.beginningOfPassWriteIndex,
                            }, staging);
                        }
                        const pass = getEncoder().beginRenderPass({ depthStencilAttachment, colorAttachments,
                            timestampWrites: empty ? undefined : timestampWrites, occlusionQuerySet: command.occlusion?.querySet });
                        pass.setPipeline(command.pipeline);
                        if (command.immediates.length) pass.setImmediates(0, command.immediates);
                        if (depth?.stencilReference !== undefined) pass.setStencilReference(depth.stencilReference);
                        if (command.viewport) pass.setViewport(...command.viewport);
                        if (command.scissor) pass.setScissorRect(...command.scissor);
                        let draw = command, previousDraw;
                        for (;;) {
                            if (!sameOptionalVector(previousDraw?.blendConstant, draw.blendConstant)) {
                                pass.setBlendConstant(draw.blendConstant);
                            }
                            bindResources(pass, draw.pipeline, draw.bindings, previousDraw?.bindings);
                            for (const [i, binding] of draw.vertexBuffers.entries()) {
                                const previous = previousDraw?.vertexBuffers[i];
                                if (previous?.buffer === binding.buffer && previous.offset === binding.offset) continue;
                                pass.setVertexBuffer(binding.slot, binding.buffer, binding.offset);
                            }
                            if (draw.occlusion) pass.beginOcclusionQuery(draw.occlusion.index);
                            if (indirect) {
                                if (draw.index) {
                                    const index = draw.index;
                                    pass.setIndexBuffer(index.buffer, index.format, index.offset, index.size);
                                    pass.drawIndexedIndirect(indirect, 0);
                                } else {
                                    pass.drawIndirect(indirect, 0);
                                }
                            } else if (draw.count && draw.instanceCount) {
                                if (draw.index) {
                                    const { buffer, format, offset, size, first, baseVertex } = draw.index;
                                    pass.setIndexBuffer(buffer, format, offset, size);
                                    pass.drawIndexed(draw.count, draw.instanceCount, first, baseVertex, draw.firstInstance);
                                } else {
                                    pass.draw(draw.count, draw.instanceCount, draw.firstVertex, draw.firstInstance);
                                }
                            }
                            if (draw.occlusion) pass.endOcclusionQuery();
                            const next = commands[commandIndex + 1];
                            if (!next || !compatibleWebRenderDraws(draw, next)) break;
                            previousDraw = draw;
                            draw = next;
                            commandIndex++;
                        }
                        pass.end();
                        if (empty && timestampWrites?.endOfPassWriteIndex !== undefined) {
                            encodeTimestampMarker(getEncoder(), {
                                querySet: timestampWrites.querySet, endOfPassWriteIndex: timestampWrites.endOfPassWriteIndex,
                            }, staging);
                        }
                        break;
                    }
                    case "copyTexture": {
                        const { source, destination, bytesPerRow, mipLevel, offset, z, depth } = command;
                        if (depth === 0) break;
                        const scale = 2 ** mipLevel;
                        const astc = /^astc-(\d+)x(\d+)-/.exec(source.format);
                        const block = /^(bc|etc2-|eac-)/.test(source.format) ? 4 : 1;
                        const blockShape = astc ? [Number(astc[1]), Number(astc[2])] : [block, block];
                        const size = [source.width, source.height].map((axis, index) => {
                            const logical = Math.max(1, Math.floor(axis / scale));
                            const dimension = blockShape[index];
                            return Math.ceil(logical / dimension) * dimension;
                        });
                        const aspect = bufferCopyAspect(source, command.aspect);
                        getEncoder().copyTextureToBuffer({ texture: source, mipLevel, aspect, origin: [0, 0, z] },
                            { buffer: destination, bytesPerRow, offset, rowsPerImage: command.rowsPerImage ?? size[1] / blockShape[1] }, [...size, depth]);
                        break;
                    }
                    case "copyTextureRegionToBuffer":
                        if (!command.size.includes(0)) {
                            getEncoder().copyTextureToBuffer(
                                { texture: command.source, origin: command.origin, mipLevel: command.mipLevel, aspect: command.aspect },
                                { buffer: command.destination, offset: command.offset, bytesPerRow: command.bytesPerRow,
                                    rowsPerImage: command.rowsPerImage ?? (command.size[2] > 1
                                        ? textureBlockRows(command.source.format, command.size[1]) : undefined) }, command.size);
                        }
                        break;
                    case "copyTextureRegion":
                        if (!command.size.includes(0)) {
                            if (command.src.texture === command.dst.texture &&
                                command.src.texture.dimension === "3d" && command.src.mipLevel === command.dst.mipLevel) {
                                // WebGPU treats the whole 3D mip as one subresource even when
                                // the source and destination depth ranges are disjoint.
                                const temporary = device.createTexture({ size: command.size, dimension: "3d",
                                    format: command.src.texture.format,
                                    usage: GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST });
                                staging.push(temporary);
                                getEncoder().copyTextureToTexture(command.src, { texture: temporary }, command.size);
                                getEncoder().copyTextureToTexture({ texture: temporary }, command.dst, command.size);
                            } else {
                                getEncoder().copyTextureToTexture(command.src, command.dst, command.size);
                            }
                        }
                        break;
                    case "uploadTexture":
                        if (command.size.includes(0)) break;
                        getEncoder().copyBufferToTexture(
                            { buffer: command.source, offset: command.offset, bytesPerRow: command.bytesPerRow,
                                rowsPerImage: command.rowsPerImage ?? (command.size[2] > 1
                                    ? textureBlockRows(command.destination.format, command.size[1]) : undefined) },
                            { texture: command.destination, origin: command.origin, mipLevel: command.mipLevel, aspect: command.aspect },
                            command.size,
                        );
                        break;
                    case "writeTexture":
                        if (!command.size.includes(0)) {
                            flush();
                            device.queue.writeTexture(command.destination, command.bytes, command.layout, command.size);
                        }
                        break;
                    case "read":
                        flush();
                        await command.buffer.mapAsync(GPUMapMode.READ, 0, command.size);
                        try {
                            validateReferences();
                            header.setUint32(offset, command.size / 4, true);
                            reply.set(new Uint8Array(command.buffer.getMappedRange(0, command.size)), offset + 4);
                            offset += command.size + 4;
                            readCount += 1;
                        } finally {
                            command.buffer.unmap();
                        }
                        break;
                    }
                }
                flush();
                if (canPipeline) {
                    inFlightGroupedPackets++;
                    retirement = retirements.include();
                    return true;
                }
                await device.queue.onSubmittedWorkDone();
            }, undefined, canPipeline ? () => {
                if (inFlightGroupedPackets < 16) onSubmitted();
            } : undefined);
            if (retirement) await retirement;
            header.setUint32(0, readCount, true);
            return reply;
        } finally {
            if (retirement) {
                // Cleanup also waits when WebGPU validation rejects the submitted packet.
                await retirement.catch(() => {});
                inFlightGroupedPackets--;
            }
            for (const buffer of staging) buffer.destroy();
        }
    }

    async function handle(bytes, onSubmitted) {
        if (closed) throw Object.assign(new Error("WebGPU host closed"), { status: 3 });
        const packet = new Reader(bytes);
        const operation = packet.word();
        if (lost && ![2, 4, 5, 9, 11, 18, 22, 25].includes(operation)) throw Object.assign(new Error(lost), { status: 3 });
        switch (operation) {
        case 1: {
            const id = packet.id();
            const size = packet.size();
            let usage = packet.word();
            const mappedAtCreation = packet.word() !== 0;
            packet.done();
            if (buffers.has(id)) throw new Error("Duplicate WebGPU buffer");
            if (usage & GPUBufferUsage.INDIRECT) usage |= GPUBufferUsage.COPY_SRC;
            const allocation = { cancelled: false };
            if (!pendingBufferAllocations.has(id)) pendingBufferAllocations.set(id, new Set());
            pendingBufferAllocations.get(id).add(allocation);
            let buffer;
            try {
                buffer = adopt(await withErrors(() => device.createBuffer({ size, usage, mappedAtCreation }), resource => resource.destroy()));
            } finally {
                const pending = pendingBufferAllocations.get(id);
                pending?.delete(allocation);
                if (pending?.size === 0) pendingBufferAllocations.delete(id);
            }
            if (allocation.cancelled) {
                buffer.destroy();
                throw Object.assign(new Error("Browser buffer released during allocation"), { status: 1 });
            }
            if (buffers.has(id)) {
                buffer.destroy();
                throw new Error("Duplicate WebGPU buffer");
            }
            if (mappedAtCreation) {
                try {
                    mappings.set(id, { offset: 0, bytes: new Uint8Array(buffer.getMappedRange()), writable: true });
                } catch (error) {
                    buffer.destroy();
                    throw error;
                }
            }
            buffers.set(id, buffer);
            break;
        }
        case 2: {
            const id = packet.id();
            packet.done();
            for (const allocation of pendingBufferAllocations.get(id) ?? []) allocation.cancelled = true;
            buffers.get(id)?.destroy();
            buffers.delete(id);
            mappings.delete(id);
            pendingMappings.delete(id);
            break;
        }
        case 3: await allocatePipeline(packet); break;
        case 4: {
            const id = packet.id();
            packet.done();
            cancelResourceAllocations(pipelines, id);
            pipelines.delete(id);
            break;
        }
        case 5: {
            const prefix = `${packet.wide()}:`;
            packet.done();
            for (const byID of pendingResourceAllocations.values()) {
                for (const [id, allocations] of byID) {
                    if (id.startsWith(prefix)) for (const allocation of allocations) allocation.cancelled = true;
                }
            }
            for (const [id, allocations] of pendingBufferAllocations) {
                if (id.startsWith(prefix)) for (const allocation of allocations) allocation.cancelled = true;
            }
            for (const resources of [buffers, textures, querySets]) {
                for (const [id, resource] of resources) {
                    if (id.startsWith(prefix)) { resource.destroy(); resources.delete(id); }
                }
            }
            for (const states of [pipelines, renderPipelines, samplers, textureViews, externalTextures]) {
                for (const id of states.keys()) if (id.startsWith(prefix)) states.delete(id);
            }
            for (const id of mappings.keys()) if (id.startsWith(prefix)) mappings.delete(id);
            for (const id of pendingMappings.keys()) if (id.startsWith(prefix)) pendingMappings.delete(id);
            for (const id of stagedSubmissions.keys()) if (id.startsWith(prefix)) stagedSubmissions.delete(id);
            break;
        }
        case 6:
            submissions += 1;
            return await submit(packet, onSubmitted);
        case 7: packet.done(); await withErrors(() => device.queue.onSubmittedWorkDone()); break;
        case 8: {
            const id = packet.id();
            const size = [packet.word(), packet.word()];
            const format = textureFormat(packet.word());
            const usage = packet.word();
            const mipLevelCount = packet.word();
            const sampleCount = packet.word();
            size.push(packet.word());
            const dimension = ["2d", "3d", "1d"][packet.word()];
            packet.done();
            if (!dimension || textures.has(id)) throw new Error("Invalid WebGPU texture dimension or duplicate texture");
            await createPublished(textures, id, () => device.createTexture({ size, format, usage, mipLevelCount, sampleCount, dimension }));
            break;
        }
        case 9: {
            const id = packet.id();
            packet.done();
            cancelResourceAllocations(textures, id);
            textures.get(id)?.destroy();
            textures.delete(id);
            break;
        }
        case 10: await allocateRenderPipeline(packet); break;
        case 11: {
            const id = packet.id();
            packet.done();
            cancelResourceAllocations(renderPipelines, id);
            renderPipelines.delete(id);
            break;
        }
        case 12: {
            const id = packet.id();
            const source = lookup(textures, id);
            packet.done();
            pendingPresentations += 1;
            try {
                await present(id, source);
            } finally {
                pendingPresentations -= 1;
            }
            break;
        }
        case 13: {
            const id = packet.id();
            const addresses = ["clamp-to-edge", "repeat", "mirror-repeat"];
            const filters = ["nearest", "linear"];
            const addressModeU = addresses[packet.word()];
            const addressModeV = addresses[packet.word()];
            const addressModeW = addresses[packet.word()];
            const minFilter = filters[packet.word()];
            const magFilter = filters[packet.word()];
            const mipmapFilter = filters[packet.word()];
            const lodMinClamp = packet.float();
            const lodMaxClamp = packet.float();
            const compareMode = packet.word();
            const compare = compareMode ? compareFunction(compareMode - 1) : undefined;
            const maxAnisotropy = packet.word();
            packet.done();
            if (!addressModeU || !addressModeV || !addressModeW || !minFilter || !magFilter || !mipmapFilter ||
                maxAnisotropy < 1 || maxAnisotropy > 65535 ||
                (maxAnisotropy > 1 && (minFilter !== "linear" || magFilter !== "linear" || mipmapFilter !== "linear"))) {
                throw new Error("Invalid WebGPU sampler descriptor");
            }
            if (samplers.has(id)) throw new Error("Duplicate WebGPU sampler");
            await createPublished(samplers, id, () =>
                device.createSampler({ addressModeU, addressModeV, addressModeW, minFilter, magFilter, mipmapFilter, lodMinClamp, lodMaxClamp, compare, maxAnisotropy }));
            break;
        }
        case 14: {
            const id = packet.id();
            packet.done();
            cancelResourceAllocations(samplers, id);
            samplers.delete(id);
            break;
        }
        case 15: {
            const id = packet.id();
            const textureId = packet.id();
            const texture = lookup(textures, textureId);
            const baseMipLevel = packet.word();
            const mipLevelCount = packet.word() ? packet.word() : undefined;
            const aspect = textureAspect(packet.word());
            const dimensionCode = packet.word();
            const dimension = [undefined, "2d", "2d-array", "cube", "cube-array", "3d", "1d"][dimensionCode];
            if (dimensionCode !== 0 && !dimension) throw new Error("Invalid WebGPU texture view dimension");
            const baseArrayLayer = packet.word();
            const arrayLayerCount = packet.word() ? packet.word() : undefined;
            packet.done();
            if (textureViews.has(id)) throw new Error("Duplicate WebGPU texture view");
            await createPublished(textureViews, id, () => {
                const view = texture.createView({ baseMipLevel, mipLevelCount, aspect, dimension, baseArrayLayer, arrayLayerCount });
                viewParents.set(view, { id: textureId, texture });
                return view;
            }, resource => resource, () => {
                if (textures.get(textureId) !== texture) {
                    throw Object.assign(new Error("Browser texture released during allocation of view"), { status: 1 });
                }
            });
            break;
        }
        case 16: {
            const id = packet.id();
            packet.done();
            cancelResourceAllocations(textureViews, id);
            textureViews.delete(id);
            break;
        }
        case 17: {
            const id = packet.id();
            const type = ["timestamp", "occlusion"][packet.word()];
            const count = packet.word();
            const label = packet.string();
            packet.done();
            if (!type || querySets.has(id)) throw new Error("Invalid WebGPU query set");
            await createPublished(querySets, id, () => device.createQuerySet({ type, count, label }));
            break;
        }
        case 18: {
            const id = packet.id();
            packet.done();
            cancelResourceAllocations(querySets, id);
            querySets.get(id)?.destroy();
            querySets.delete(id);
            break;
        }
        case 19: {
            const id = packet.id();
            const mode = packet.word();
            const offset = packet.size();
            const size = packet.size();
            packet.done();
            const buffer = lookup(buffers, id);
            if (mappings.has(id) || pendingMappings.has(id)) throw Object.assign(new Error("Browser buffer already mapped"), { status: 1 });
            const request = {};
            pendingMappings.set(id, request);
            try {
                await withErrors(() => {
                    if (pendingMappings.get(id) !== request) throw Object.assign(new Error("Browser buffer mapping cancelled"), { status: 1 });
                    return buffer.mapAsync(mode, offset, size);
                });
                if (closed || lost) throw Object.assign(new Error(lost || "WebGPU host closed"), { status: 3 });
                if (buffers.get(id) !== buffer || pendingMappings.get(id) !== request) throw Object.assign(new Error("Browser buffer released or unmapped during mapping"), { status: 1 });
                mappings.set(id, { offset, bytes: new Uint8Array(buffer.getMappedRange(offset, size)),
                    writable: mode === GPUMapMode.WRITE });
            } catch (error) {
                // A later request may already own this buffer after cancellation.
                if (buffer.mapState === "mapped" &&
                    (pendingMappings.get(id) === request ||
                     (!pendingMappings.has(id) && !mappings.has(id)))) buffer.unmap();
                throw error;
            } finally {
                if (pendingMappings.get(id) === request) pendingMappings.delete(id);
            }
            break;
        }
        case 20: {
            const id = packet.id();
            const offset = packet.size();
            const size = packet.word();
            packet.done();
            return mappedRange(id, offset, size, false).slice();
        }
        case 21: {
            const id = packet.id();
            const offset = packet.size();
            const bytes = packet.take(packet.word());
            packet.done();
            mappedRange(id, offset, bytes.length, true).set(bytes);
            break;
        }
        case 22: {
            const id = packet.id();
            packet.done();
            if (pendingMappings.delete(id) || mappings.has(id)) {
                lookup(buffers, id).unmap();
                mappings.delete(id);
            }
            break;
        }
        case 23: {
            const id = packet.id();
            const total = packet.size();
            const offset = packet.size();
            const chunk = packet.take(packet.word());
            packet.done();
            if (total <= limit || !chunk.length || offset > total || chunk.length > total - offset) {
                throw new Error("Invalid browser submission chunk");
            }
            let staged = stagedSubmissions.get(id);
            if (!staged && offset === 0) {
                staged = { bytes: new Uint8Array(total), received: 0 };
                stagedSubmissions.set(id, staged);
            }
            if (!staged || staged.bytes.length !== total || staged.received !== offset) {
                throw new Error("Out-of-order browser submission chunk");
            }
            staged.bytes.set(chunk, offset);
            staged.received += chunk.length;
            break;
        }
        case 24: {
            const id = packet.id();
            packet.done();
            const staged = lookup(stagedSubmissions, id);
            stagedSubmissions.delete(id);
            const submission = new Reader(staged.bytes);
            if (staged.received !== staged.bytes.length || submission.word() !== 6) {
                throw new Error("Incomplete staged browser submission");
            }
            submissions += 1;
            return await submit(submission, onSubmitted);
        }
        case 25: {
            const id = packet.id();
            packet.done();
            stagedSubmissions.delete(id);
            break;
        }
        case 26: {
            const id = packet.id();
            const frameToken = packet.wide();
            const frame = videoFrames.get(frameToken);
            const colorSpace = ["srgb", "display-p3"][packet.word()];
            packet.done();
            if (!frame || frame.codedWidth === 0) {
                throw Object.assign(new Error("Unknown or closed VideoFrame"), { status: 1 });
            }
            if (!colorSpace || externalTextures.has(id)) throw new Error("Invalid external texture descriptor");
            await createPublished(externalTextures, id, () => device.importExternalTexture({ source: frame, colorSpace }),
                resource => ({ texture: resource, frame }), () => {
                    if (videoFrames.get(frameToken) !== frame || frame.codedWidth === 0) {
                        throw Object.assign(new Error("VideoFrame released or closed during external texture allocation"), { status: 1 });
                    }
                });
            break;
        }
        case 27: {
            const id = packet.id();
            packet.done();
            cancelResourceAllocations(externalTextures, id);
            externalTextures.delete(id);
            break;
        }
        default: throw new Error("Unknown browser bridge operation");
        }
        return new Uint8Array();
    }

    function attachCanvas(target) {
        if (closed) throw new Error("Browser host is closed");
        if (target === canvas && context) return;
        if (context) throw new Error("Browser host already has a presentation surface");
        if (!deferCanvas) throw new Error("Browser host did not request deferred presentation");
        const targetContext = target?.getContext("webgpu");
        if (!targetContext) throw new Error("Canvas cannot supply a WebGPU surface");
        canvas = target;
        context = targetContext;
    }

    // Deferred hosts may replace a canvas after its presentation work has retired.
    function detachCanvas(target) {
        if (closed || !deferCanvas || !context || target !== canvas || pendingPresentations !== 0) return false;
        if (ownsConfiguration) context.unconfigure();
        context = undefined;
        canvas = undefined;
        configuredFormat = undefined;
        ownsConfiguration = false;
        nextCapture?.reject(new Error("Browser presentation surface detached"));
        nextCapture = undefined;
        return true;
    }

    function captureNextFrame({ signal } = {}) {
        if (closed || !context) return Promise.reject(new Error("No open browser presentation surface"));
        if (nextCapture) return Promise.reject(new Error("A browser frame capture is already pending"));
        if (signal?.aborted) return Promise.reject(signal.reason);
        return new Promise((resolve, reject) => {
            function finish(callback, value) {
                signal?.removeEventListener("abort", abort);
                callback(value);
            }
            function abort() {
                if (nextCapture === capture) nextCapture = undefined;
                finish(reject, signal.reason);
            }
            const capture = { resolve: frame => finish(resolve, frame), reject: error => finish(reject, error) };
            signal?.addEventListener("abort", abort, { once: true });
            nextCapture = capture;
        });
    }

    async function present(id, source) {
        if (presentation) {
            if (textures.get(id) !== source) throw new Error("Presentation texture was released");
            await presentation.present(source);
            presentedFrames += 1;
            return;
        }
        if (!context) throw new Error("Browser host does not have a presentation surface");
        const { width, height, format } = source;
        const capture = nextCapture;
        nextCapture = undefined;
        let staging;
        const stride = Math.ceil(width * 4 / 256) * 256;
        const canCapture = /^(rgba|bgra)8unorm(-srgb)?$/.test(format);
        try {
            await withErrors(async () => {
                if (textures.get(id) !== source) {
                    throw Object.assign(new Error("Browser texture released before presentation"), { status: 1 });
                }
                if (canvas.width !== width) canvas.width = width;
                if (canvas.height !== height) canvas.height = height;
                if (configuredFormat !== format) {
                    context.configure({ device, format, alphaMode: "opaque", usage: GPUTextureUsage.COPY_DST });
                    ownsConfiguration = true;
                }
                // Acquire and submit in the same turn before the canvas texture can expire.
                const destination = context.getCurrentTexture();
                const encoder = device.createCommandEncoder();
                encoder.copyTextureToTexture({ texture: source }, { texture: destination }, [width, height]);
                if (capture && canCapture) {
                    staging = device.createBuffer({ size: stride * height, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
                    encoder.copyTextureToBuffer({ texture: source }, { buffer: staging, bytesPerRow: stride }, [width, height]);
                }
                device.queue.submit([encoder.finish()]);
                const fence = device.queue.onSubmittedWorkDone();
                // All pending command batches were submitted before this copy.
                // The presentation fence retires both without a second GPU wait.
                retirements.followFence(fence);
                await fence;
            });
            configuredFormat = format;
            presentedFrames += 1;
        } catch (error) {
            staging?.destroy();
            capture?.reject(error);
            throw error;
        }
        if (!capture) return;
        if (!staging) {
            capture.reject(new Error(`Browser frame capture does not support ${format}`));
            return;
        }
        try {
            await withErrors(() => staging.mapAsync(GPUMapMode.READ));
            const padded = new Uint8Array(staging.getMappedRange());
            const pixels = new Uint8ClampedArray(width * height * 4);
            for (let row = 0; row < height; row++) pixels.set(padded.subarray(row * stride, row * stride + width * 4), row * width * 4);
            if (format.startsWith("bgra")) {
                for (let i = 0; i < pixels.length; i += 4) [pixels[i], pixels[i + 2]] = [pixels[i + 2], pixels[i]];
            }
            capture.resolve({ width, height, pixels });
        } catch (error) {
            capture.reject(error);
        } finally {
            staging.destroy();
        }
    }

    // A custom surface must share this device. The owner copies borrowed textures before returning.
    if (presentation) {
        try { presentation.connect(device, Boolean(compatible)); }
        catch (error) { device.destroy(); throw error; }
    }
    return {
        maxSampledTexturesPerShaderStage: sampledTextureLimit,
        maxBufferSize: device.limits.maxBufferSize,
        maxComputeWorkgroupStorageSize: device.limits.maxComputeWorkgroupStorageSize,
        maxComputeInvocationsPerWorkgroup: device.limits.maxComputeInvocationsPerWorkgroup,
        maxComputeWorkgroupSize: {
            x: device.limits.maxComputeWorkgroupSizeX,
            y: device.limits.maxComputeWorkgroupSizeY,
            z: device.limits.maxComputeWorkgroupSizeZ,
        },
        maxComputeWorkgroupsPerDimension: device.limits.maxComputeWorkgroupsPerDimension,
        maxVertexAttributes: device.limits.maxVertexAttributes,
        maxVertexBuffers: device.limits.maxVertexBuffers,
        maxBindGroupsPlusVertexBuffers: device.limits.maxBindGroupsPlusVertexBuffers ?? 24,
        maxVertexBufferArrayStride: device.limits.maxVertexBufferArrayStride,
        maxInterStageShaderVariables: device.limits.maxInterStageShaderVariables,
        maxColorAttachments: device.limits.maxColorAttachments,
        maxColorAttachmentBytesPerSample: device.limits.maxColorAttachmentBytesPerSample,
        supportsVertexFormatSnorm1010102,
        maxImmediateSize: navigator.gpu.wgslLanguageFeatures?.has("immediate_address_space")
            ? device.limits.maxImmediateSize ?? 0 : 0,
        maxTextureDimension2D: device.limits.maxTextureDimension2D,
        supportsReadableStorage: navigator.gpu.wgslLanguageFeatures?.has("readonly_and_readwrite_storage_textures") ?? false,
        supportsPresentation: context != null || deferCanvas || Boolean(presentation),
        supportsShaderF16: device.features.has("shader-f16"),
        supportsIndirectFirstInstance: indirectFirstInstance,
        supportsClipDistances: device.features.has("clip-distances"),
        supportsPrimitiveIndex: device.features.has("primitive-index"),
        supportsDepthClipControl: device.features.has("depth-clip-control"),
        supportsTimestampQuery: device.features.has("timestamp-query"),
        supportsSubgroups: device.features.has("subgroups"),
        supportsSubgroupSizeControl: device.features.has("subgroup-size-control"),
        subgroupMinSize: adapter.info.subgroupMinSize ?? 0,
        subgroupMaxSize: adapter.info.subgroupMaxSize ?? 0,
        supportsSubgroupID: device.features.has("subgroups") && (navigator.gpu.wgslLanguageFeatures?.has("subgroup_id") ?? false),
        supportsSubgroupUniformity: navigator.gpu.wgslLanguageFeatures?.has("subgroup_uniformity") ?? false,
        supportsLinearIndexing: navigator.gpu.wgslLanguageFeatures?.has("linear_indexing") ?? false,
        supportsDualSourceBlending: device.features.has("dual-source-blending"),
        supportsTextureCompressionBC: device.features.has("texture-compression-bc"),
        supportsTextureCompressionETC2: device.features.has("texture-compression-etc2"),
        supportsTextureCompressionASTC: device.features.has("texture-compression-astc"),
        supportsTextureCompressionBCSliced3D: device.features.has("texture-compression-bc-sliced-3d"),
        supportsTextureCompressionASTCSliced3D: device.features.has("texture-compression-astc-sliced-3d"),
        supportsFloat32Filtering: device.features.has("float32-filterable"),
        supportsFloat32Blending: device.features.has("float32-blendable"),
        supportsTextureFormatsTier1: device.features.has("texture-formats-tier1"),
        supportsTextureFormatsTier2: device.features.has("texture-formats-tier2"),
        supportsRG11B10Render: device.features.has("rg11b10ufloat-renderable"),
        supportsDepth32FloatStencil8: device.features.has("depth32float-stencil8"),
        supportsBGRA8UnormStorage: device.features.has("bgra8unorm-storage"),
        multisampledFloat32Mask,
        supportsUniformBufferStandardLayout: navigator.gpu.wgslLanguageFeatures?.has("uniform_buffer_standard_layout") ?? false,
        adapter: { vendor: adapter.info.vendor, fallback: adapter.info.isFallbackAdapter },
        registerVideoFrame,
        unregisterVideoFrame: token => videoFrames.delete(token),
        handle,
        attachCanvas,
        detachCanvas,
        captureNextFrame,
        metrics: () => ({
            submissions, remainingResources: buffers.size + textures.size + textureViews.size + samplers.size +
                pipelines.size + renderPipelines.size + querySets.size + mappings.size + stagedSubmissions.size +
                externalTextures.size + videoFrames.size,
            presentedFrames, surfaceSize: configuredFormat !== undefined ? [canvas.width, canvas.height] : null,
        }),
        close() {
            if (closed) return;
            closed = true;
            nextCapture?.reject(new Error("Browser host is closed"));
            nextCapture = undefined;
            for (const resources of [buffers, mappings, pendingMappings, textures, textureViews, samplers, pipelines,
                renderPipelines, querySets, stagedSubmissions, externalTextures, videoFrames]) resources.clear();
            if (ownsConfiguration) context.unconfigure();
            device.destroy();
        },
    };
}
