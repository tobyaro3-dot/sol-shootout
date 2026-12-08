import { vercelHandler } from '../lib/http.mjs';
import { recoverRoute } from '../lib/players.mjs';
export default vercelHandler(recoverRoute);
