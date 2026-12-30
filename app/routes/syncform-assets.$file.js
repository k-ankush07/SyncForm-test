const files = import.meta.glob(
  "../../extensions/sync-form-test/assets/*.{js,css}",
  { query: "?raw", import: "default", eager: true }
);

export function loader({ params }) {
  const match = Object.entries(files).find(([path]) =>
    path.endsWith(`/${params.file}`)
  );
  if (!match) return new Response("Not found", { status: 404 });

  return new Response(match[1], {
    headers: {
      "Content-Type": params.file.endsWith(".css")
        ? "text/css; charset=utf-8"
        : "application/javascript; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=300",
    },
  });
}