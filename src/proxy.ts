import createMiddleware from 'next-intl/middleware';
import { routing } from './i18n/routing';

export default createMiddleware(routing);

export const config = {
  // Bosh sahifa ("/" — Sumo Lab), statik fayllar va Next ichki yo'llaridan tashqari hamma sahifalar
  matcher: '/((?!api|_next|_vercel|sumolab|.*\\..*).+)',
};
