/**
 * Arranque de produção para o cPanel da Trignosfera
 * (CloudLinux «Setup Node.js App» / Phusion Passenger).
 *
 * O Passenger define o ficheiro de arranque como `server.js` e intercepta a
 * primeira chamada a `http.Server.listen()`, ligando a app ao socket dele
 * (o valor de PORT é ignorado nesse caso). Localmente, PORT escolhe a porta.
 *
 * Não define hostname fixo: sem HOSTNAME, o servidor ouve em todas as
 * interfaces, como o Node faz por omissão.
 */
const next = require("next");
const http = require("http");

const dev = process.env.NODE_ENV !== "production";
const parsedPort = Number(process.env.PORT);
const port = Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 3000;
const hostname = process.env.HOSTNAME || undefined;

const app = next({ dev, port, ...(hostname ? { hostname } : {}) });
const handle = app.getRequestHandler();

app
  .prepare()
  .then(() => {
    const server = http.createServer((req, res) => {
      handle(req, res).catch((err) => {
        console.error("Erro ao tratar o pedido:", err);
        if (!res.headersSent) res.statusCode = 500;
        res.end("Erro interno.");
      });
    });

    const onListening = () => {
      console.log(`> Siept IT pronto (${dev ? "desenvolvimento" : "produção"}) na porta ${port}`);
    };
    if (hostname) server.listen(port, hostname, onListening);
    else server.listen(port, onListening);
  })
  .catch((err) => {
    console.error("Falha ao preparar o Next.js:", err);
    process.exit(1);
  });
