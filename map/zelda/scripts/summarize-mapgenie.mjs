const url = process.argv[2];
const data = await (await fetch(url)).json();
const pageUrl = process.argv[3];
let categoriesSource = data.categories;
if (pageUrl) {
  const html = await (await fetch(pageUrl)).text();
  const start = html.indexOf('window.mapData = ') + 17;
  const pageData = JSON.parse(html.slice(start, html.indexOf(';window.', start)));
  categoriesSource = pageData.categories;
  console.log('config', JSON.stringify(pageData.mapConfig ?? {}, null, 2).slice(0, 10000));
}
console.log('keys', Object.keys(data));
console.log('locations', data.locations?.length);
const categories = Object.values(categoriesSource ?? {});
for (const category of categories) {
  if (/quest|shrine|korok|tear/i.test(category.title)) {
    const points = data.locations.filter((location) => location.category_id === category.id);
    console.log(category.id, category.title, points.length, JSON.stringify(points[0]).slice(0, 1200));
  }
}
