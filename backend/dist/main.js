"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const core_1 = require("@nestjs/core");
const common_1 = require("@nestjs/common");
const app_module_1 = require("./app.module");
async function bootstrap() {
    const app = await core_1.NestFactory.create(app_module_1.AppModule, {
        logger: ['log', 'warn', 'error'],
    });
    app.enableCors({ origin: '*' });
    app.useGlobalPipes(new common_1.ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: false,
    }));
    const port = process.env.PORT || 3001;
    await app.listen(port);
    console.log(`Order Matching Engine running on http://localhost:${port}`);
    console.log(`WebSocket server running on ws://localhost:${port}`);
}
bootstrap();
//# sourceMappingURL=main.js.map