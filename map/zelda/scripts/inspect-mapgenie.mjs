const url = process.argv[2];
const text = await (await fetch(url)).text();
for (const keyword of ['locations', '/maps/', 'location_category', 'loadLocations']) {
  let index = -1;
  let shown = 0;
  while ((index = text.indexOf(keyword, index + 1)) >= 0 && shown < 12) {
    console.log(`\n${keyword} @ ${index}\n${text.slice(Math.max(0, index - 300), index + 500)}`);
    shown += 1;
  }
}
