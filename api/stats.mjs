import { vercelHandler } from '../lib/http.mjs';
import { statsRoute } from '../lib/stats.mjs';
export default vercelHandler(statsRoute);
