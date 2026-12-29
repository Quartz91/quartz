/* =========================================================
   Quartz 服务入口
   - 静态站点 + DeepSeek API 代理 + 按 IP 限流
   - 本地运行：node tools/dev-server.mjs
   - 生产运行：npm start（同样是你自己的 Node 进程）
   ========================================================= */
import { loadConfig, loadEnvFile, projectRoot } from '../server/config.mjs';
import { createQuartzServer } from '../server/app.mjs';

loadEnvFile();
const config = loadConfig();
const server = createQuartzServer({ config });

server.listen(config.port, config.host, () => {
  const apiState = config.deepseek.apiKey
    ? `已配置（${config.deepseek.model}）`
    : '未配置（请复制 .env.example 为 .env 并填写 DEEPSEEK_API_KEY）';

  console.log(`Quartz 服务已启动：http://${config.host}:${config.port}`);
  console.log(`静态目录：${config.root}`);
  if (config.root === projectRoot) {
    console.warn('未检测到 dist/index.html，当前使用项目根目录。生产环境请先运行 npm run build。');
  }
  console.log(`DeepSeek API：${apiState}`);
  console.log(
    `每个 IP 额度：${config.limits.rateLimitPerMinute} 次/分钟，`
    + `${config.limits.rateLimitPerDay} 次/天，`
    + `${config.limits.dailyTokenLimit} tokens/天`
  );
});

server.on('error', (error) => {
  console.error(`[server] ${error.message}`);
  process.exitCode = 1;
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
  });
}
