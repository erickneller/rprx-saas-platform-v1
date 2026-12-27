export function isCertificationOnlyAllowedPath(path: string) {
  return path === '/certification' || path.startsWith('/certification/') ||
    ['/auth/callback', '/complete-phone', '/reset-password', '/privacy', '/terms', '/unsubscribe'].includes(path);
}

export function certificationLoginPath(next = '/certification') {
  const safeNext = next === '/certification' || next.startsWith('/certification/') ? next : '/certification';
  return `/certification/login?next=${encodeURIComponent(safeNext)}`;
}
