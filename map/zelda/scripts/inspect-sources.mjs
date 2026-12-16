const url = process.argv[2];
const html = await (await fetch(url)).text();
const scripts = [...html.matchAll(/<script[^>]+src=["']([^"']+)/g)].map((match) => match[1]);
console.log(scripts.join('\n'));
