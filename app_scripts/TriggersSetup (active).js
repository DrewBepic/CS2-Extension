function setupTriggers() {
  const props = PropertiesService.getScriptProperties();
  const existing = ScriptApp.getProjectTriggers().map(t => t.getHandlerFunction());
  const zone = "America/New_York";

  const add = (name, schedule, build) => {
    if (existing.includes(name)) {
      console.log(name + " already has a trigger, skipped");
      return;
    }
    const t = build(ScriptApp.newTrigger(name).timeBased()).create();
    props.setProperty("trigger_" + t.getUniqueId(), schedule);
    console.log("Created " + name);
  };

  add("keepWarm", "every 5 minutes", b => b.everyMinutes(5));
  add("addCharmsToSkins", "daily, 5am to 6am",
    b => b.everyDays(1).atHour(5).inTimezone(zone));
  add("runAll", "every hour", b => b.everyHours(1));
  add("saturdayRun", "Saturdays, 5pm to 6pm",
    b => b.onWeekDay(ScriptApp.WeekDay.SATURDAY).atHour(17).inTimezone(zone));
}