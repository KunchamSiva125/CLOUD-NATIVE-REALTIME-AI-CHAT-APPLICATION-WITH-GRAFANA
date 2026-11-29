import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'handle-socket-errors',
      configureServer() {
        // Suppress unhandled socket write aborts caused by client tab reload/navigation
        process.on('uncaughtException', (err: any) => {
          if (
            err?.code === 'ECONNABORTED' ||
            err?.code === 'ECONNRESET' ||
            err?.code === 'EPIPE' ||
            err?.message?.includes('ECONNABORTED')
          ) {
            return;
          }
          console.error('Unhandled Server Exception:', err);
        });
      }
    }
  ],
  define: {
    global: 'window',
  },
  server: {
    port: 5173,
    host: '0.0.0.0',
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
        timeout: 600000,
        proxyTimeout: 600000,
        configure: (proxy) => {
          proxy.on('error', (err: any) => {
            if (err?.code === 'ECONNABORTED' || err?.code === 'ECONNRESET' || err?.code === 'EPIPE') {
              return;
            }
            console.error('API Proxy Error:', err?.message || err);
          });
        }
      },
      '/actuator': {
        target: 'http://localhost:8080',
        changeOrigin: true,
        configure: (proxy) => {
          proxy.on('error', (err: any) => {
            if (err?.code === 'ECONNABORTED' || err?.code === 'ECONNRESET' || err?.code === 'EPIPE') {
              return;
            }
            console.error('Actuator Proxy Error:', err?.message || err);
          });
        }
      },
      '/ws': {
        target: 'http://localhost:8080',
        ws: true,
        configure: (proxy) => {
          proxy.on('error', (err: any) => {
            if (err?.code === 'ECONNABORTED' || err?.code === 'ECONNRESET' || err?.code === 'EPIPE') {
              return;
            }
            console.error('WebSocket Proxy Error:', err?.message || err);
          });
          proxy.on('proxyReqWs', (_proxyReq, _req, socket) => {
            socket.on('error', (err: any) => {
              if (err?.code === 'ECONNABORTED' || err?.code === 'ECONNRESET' || err?.code === 'EPIPE') {
                return;
              }
            });
          });
        }
      }
    }
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts'
  }
});
