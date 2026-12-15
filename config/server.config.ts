import http from 'http';
import express from 'express';
import logger from '../lib/logger';
import { env } from './env';

export default class HttpServer {
    private port: number;
    private httpServer: http.Server;
    private static _instance: HttpServer;
    public app: express.Application;

    private constructor() {
        this.port = env.port;
        this.app = express();
        this.httpServer = http.createServer(this.app);
    }

    public static get instance(): HttpServer {
        if (!this._instance) {
            this._instance = new HttpServer();
        }
        return this._instance;
    }

    start(): Promise<void> {
        return new Promise((resolve, reject) => {
            this.httpServer.once('error', reject);
            this.httpServer.listen(this.port, () => {
                logger.info(`API Server corriendo en el puerto ${this.port}`);
                resolve();
            });
        });
    }

    stop(): Promise<void> {
        return new Promise((resolve) => this.httpServer.close(() => resolve()));
    }
}
