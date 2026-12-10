import { vercelHandler } from '../lib/http.mjs';
import { roundRoute } from '../lib/rounds.mjs';
export default vercelHandler(roundRoute);
