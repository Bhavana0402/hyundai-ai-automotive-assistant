import { config } from './config.js';
import { createApp } from './app.js';

const app = createApp();

app.listen(config.port, () => {
  console.log(`Hyundai AI Automotive Assistant running on http://localhost:${config.port}`);
});
