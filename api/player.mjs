import { vercelHandler } from '../lib/http.mjs';
import { playerRoute } from '../lib/players.mjs';
export default vercelHandler(playerRoute);
