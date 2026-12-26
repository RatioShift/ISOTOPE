/* Vercel Serverless Entry — wraps Isotope HTTP server handler cleanly */
import { createAppServer } from '../app/server/index.js';

const server = createAppServer();

export default function handler(req, res) {
  server.emit('request', req, res);
}
