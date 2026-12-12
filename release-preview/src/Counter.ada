@component(id: "example.counter")
struct Counter {
    @export var value = 0;
}

@system(id: "example.count-ticks")
class CountTicks {
    @query(Counter)
    var counters;

    func update(context) {
        for (var entity in counters) {
            entity.counter.value += 1;
        }
    }
}

@test("Counts three ticks")
func countsThreeTicks() {
    var world = TestWorld();
    var entity = world.spawn([Counter()]);
    world.runSystem(CountTicks, 3);

    var ticks = world.read(entity, "Counter", "value");
    expectEqual(ticks, 3);
}
