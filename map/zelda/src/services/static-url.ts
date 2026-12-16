export function staticUrl(path: string, base = import.meta.env.BASE_URL): string {
  if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(path)) return path;
  const normalizedBase = base && !base.endsWith('/') ? `${base}/` : base;
  return `${normalizedBase}${path.replace(/^\/+/, '')}`;
}
