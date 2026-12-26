require("dotenv").config();

const express = require("express");
const http = require("http");
const cors = require("cors");
const { Server } = require("socket.io");

const app = express();

app.use(cors({
  origin: "*"
}));

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*"
  }
});

const rooms = {};

io.on("connection", (socket) => {

  socket.on("join-room", ({ roomId, user }) => {

    socket.join(roomId);

    if (!rooms[roomId]) {
      rooms[roomId] = [];
    }

    rooms[roomId].push({
      socketId: socket.id,
      user
    });

    socket.emit("all-users", rooms[roomId]);

    socket.to(roomId).emit("user-joined", {
      socketId: socket.id,
      user
    });

    io.to(roomId).emit("participant-count", {
      count: rooms[roomId].length
    });

  });

  socket.on("offer", ({ target, sdp, caller }) => {

    io.to(target).emit("offer", {
      sender: socket.id,
      caller,
      sdp
    });

  });

  socket.on("answer", ({ target, sdp }) => {

    io.to(target).emit("answer", {
      sender: socket.id,
      sdp
    });

  });

  socket.on("ice-candidate", ({ target, candidate }) => {

    io.to(target).emit("ice-candidate", {
      sender: socket.id,
      candidate
    });

  });

  socket.on("send-message", ({ roomId, message, user }) => {

    io.to(roomId).emit("new-message", {
      user,
      message,
      createdAt: new Date()
    });

  });

  socket.on("raise-hand", ({ roomId, user }) => {

    io.to(roomId).emit("hand-raised", {
      user
    });

  });

  socket.on("disconnect", () => {

    for (const roomId in rooms) {

      rooms[roomId] = rooms[roomId].filter(
        u => u.socketId !== socket.id
      );

      socket.to(roomId).emit("user-left", {
        socketId: socket.id
      });

      io.to(roomId).emit("participant-count", {
        count: rooms[roomId].length
      });

    }

  });

});

server.listen(process.env.PORT || 3001, () => {
  console.log("SERVER RUNNING");
});