import { Client } from "pg";
import { requireEnv } from "./_env";

async function main() {
  const env = requireEnv(["DATABASE_URL", "APP_URL", "CRON_SECRET"]);
  const baseUrl = env.APP_URL.replace(/\/+$/, "");
  const endpoint = `${baseUrl}/api/cron/push`;

  const headersJson = JSON.stringify({
    "Content-Type": "application/json",
    Authorization: `Bearer ${env.CRON_SECRET}`,
  });

  const isLocal =
    env.DATABASE_URL.includes("localhost") ||
    env.DATABASE_URL.includes("127.0.0.1");

  const client = new Client({
    connectionString: env.DATABASE_URL,
    ssl: isLocal ? false : { rejectUnauthorized: false },
  });

  await client.connect();
  try {
    await client.query(`
      do $$
      begin
        perform cron.unschedule('daily_push');
      exception
        when others then null;
      end;
      $$;
    `);

    await client.query(
      `
      select cron.schedule(
        'daily_push',
        '35 3 * * *',
        format(
          'do $body$ begin if exists (select 1 from public.notifications where pushed_at is null) then perform net.http_post(url := %L, headers := %L::jsonb, body := ''{}''::jsonb, timeout_milliseconds := 20000); end if; end $body$;',
          $1::text,
          $2::text
        )
      );
      `,
      [endpoint, headersJson]
    );

    console.log(
      `Scheduled pg_cron job 'daily_push' at 35 3 * * * (09:05 IST) -> ${endpoint}`
    );
  } finally {
    await client.end();
  }
}

main().catch((err: unknown) => {
  console.error(
    "db:cron failed:",
    err instanceof Error ? err.message : "Unknown error"
  );
  process.exit(1);
});
