import { vercelHandler } from '../lib/http.mjs';
import { boardRoute } from '../lib/boards.mjs';
export default vercelHandler(boardRoute);
