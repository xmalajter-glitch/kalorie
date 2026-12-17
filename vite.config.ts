import { defineConfig, loadEnv, type Connect, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import {
  analyzeFoodOnServer,
  AnalyzeHttpError,
  type AnalyzeRequestPayload,
} from './server/geminiAnalyze';

function kalorikLocalApiPlugin(env: Record<string, string>): Plugin {
  const registerMiddleware = (middlewares: Connect.Server) => {
    middlewares.use('/api/analyze', (rawReq, rawRes) => {
      const req = rawReq as unknown as NodeJS.ReadableStream & { method?: string };
      const res = rawRes as unknown as {
        statusCode: number;
        setHeader: (k: string, v: string) => void;
        end: (body: string) => void;
      };
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');

      if (req.method !== 'POST') {
        res.statusCode = 405;
        res.end(JSON.stringify({ error: 'Povolená je len metóda POST.' }));
        return;
      }

      const chunks: Uint8Array[] = [];
      let totalBytes = 0;

      req.on('data', (chunk: Uint8Array) => {
        totalBytes += chunk.length;
        if (totalBytes <= 10_000_000) {
          chunks.push(chunk);
        }
      });

      req.on('end', async () => {
        try {
          if (totalBytes > 10_000_000) {
            res.statusCode = 413;
            res.end(JSON.stringify({ error: 'Fotografia je príliš veľká.' }));
            return;
          }

          const rawBody = Buffer.concat(chunks).toString('utf-8');
          const payload = JSON.parse(rawBody || '{}') as AnalyzeRequestPayload;

          const result = await analyzeFoodOnServer(payload, {
            apiKey: env.GEMINI_API_KEY,
            model: env.GEMINI_MODEL || 'gemini-flash-latest',
          });

          res.statusCode = 200;
          res.end(JSON.stringify(result));
        } catch (err) {
          if (err instanceof AnalyzeHttpError) {
            res.statusCode = err.status;
            res.end(JSON.stringify({ error: err.message }));
            return;
          }
          res.statusCode = 500;
          res.end(
            JSON.stringify({ error: 'Nastala chyba pri spracovaní AI analýzy.' })
          );
        }
      });
    });
  };

  return {
    name: 'kalorik-local-api',
    configureServer(server) {
      registerMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      registerMiddleware(server.middlewares);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [react(), tailwindcss(), kalorikLocalApiPlugin(env)],
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            supabase: ['@supabase/supabase-js'],
            react: ['react', 'react-dom'],
          },
        },
      },
    },
    server: {
      port: 5173,
      host: true,
    },
  };
});
