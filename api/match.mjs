import { vercelHandler } from '../lib/http.mjs';
import { matchRoute } from '../lib/matches.mjs';
export default vercelHandler(matchRoute);
