const { OpenWorldServer } = require('./gameServer');

const server = new OpenWorldServer();
server.start().then((port) => {
  console.log(`OpenWorld Multiplayer Server listening on port ${port}`);
});
