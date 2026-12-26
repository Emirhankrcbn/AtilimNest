const socket = io("http://localhost:5000");

const ROOM_ID = "software-engineering";

const peers = {};

let localStream;

const localVideo =
  document.getElementById("localVideo");

async function init() {

  localStream =
    await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: true
    });

  localVideo.srcObject = localStream;

  socket.emit("join-room", {
    roomId: ROOM_ID,
    user: {
      name: "Yiğit",
      role: "student"
    }
  });

}

init();

function createPeerConnection(socketId) {

  const peer = new RTCPeerConnection({
    iceServers: [
      {
        urls: "stun:stun.l.google.com:19302"
      }
    ]
  });

  localStream.getTracks().forEach(track => {
    peer.addTrack(track, localStream);
  });

  peer.ontrack = (event) => {

    let video =
      document.getElementById(socketId);

    if (!video) {

      video = document.createElement("video");

      video.id = socketId;
      video.autoplay = true;
      video.playsInline = true;

      document
        .getElementById("remoteVideos")
        .appendChild(video);

    }

    video.srcObject = event.streams[0];

  };

  peer.onicecandidate = (event) => {

    if (event.candidate) {

      socket.emit("ice-candidate", {
        target: socketId,
        candidate: event.candidate
      });

    }

  };

  return peer;
}

socket.on("all-users", async (users) => {

  for (const user of users) {

    if (user.socketId === socket.id)
      continue;

    const peer =
      createPeerConnection(user.socketId);

    peers[user.socketId] = peer;

    const offer =
      await peer.createOffer();

    await peer.setLocalDescription(offer);

    socket.emit("offer", {
      target: user.socketId,
      sdp: offer,
      caller: socket.id
    });

  }

});

socket.on("offer", async ({ sender, sdp }) => {

  const peer =
    createPeerConnection(sender);

  peers[sender] = peer;

  await peer.setRemoteDescription(
    new RTCSessionDescription(sdp)
  );

  const answer =
    await peer.createAnswer();

  await peer.setLocalDescription(answer);

  socket.emit("answer", {
    target: sender,
    sdp: answer
  });

});

socket.on("answer", async ({ sender, sdp }) => {

  const peer = peers[sender];

  if (!peer) return;

  await peer.setRemoteDescription(
    new RTCSessionDescription(sdp)
  );

});

socket.on(
  "ice-candidate",
  async ({ sender, candidate }) => {

    const peer = peers[sender];

    if (!peer) return;

    await peer.addIceCandidate(
      new RTCIceCandidate(candidate)
    );

  }
);

function toggleCamera() {

  localStream
    .getVideoTracks()[0]
    .enabled = !localStream
      .getVideoTracks()[0]
      .enabled;

}

function toggleMic() {

  localStream
    .getAudioTracks()[0]
    .enabled = !localStream
      .getAudioTracks()[0]
      .enabled;

}

async function shareScreen() {

  const screenStream =
    await navigator
      .mediaDevices
      .getDisplayMedia({
        video: true
      });

  const screenTrack =
    screenStream.getVideoTracks()[0];

  for (const id in peers) {

    const sender = peers[id]
      .getSenders()
      .find(s => s.track.kind === "video");

    sender.replaceTrack(screenTrack);

  }

  localVideo.srcObject = screenStream;

}

function sendMessage() {

  const input =
    document.getElementById("msgInput");

  socket.emit("send-message", {
    roomId: ROOM_ID,
    message: input.value,
    user: {
      name: "Yiğit"
    }
  });

  input.value = "";

}

socket.on("new-message", (data) => {

  const box =
    document.getElementById("chatBox");

  const div =
    document.createElement("div");

  div.innerHTML =
    `<b>${data.user.name}</b>: ${data.message}`;

  box.appendChild(div);

});

function raiseHand() {

  socket.emit("raise-hand", {
    roomId: ROOM_ID,
    user: {
      name: "Yiğit"
    }
  });

}

socket.on("hand-raised", ({ user }) => {

  alert(user.name + " raised hand");

});

socket.on("participant-count", ({ count }) => {

  document.getElementById(
    "participantCount"
  ).innerText = count;

});

socket.on("user-left", ({ socketId }) => {

  const video =
    document.getElementById(socketId);

  if (video) {
    video.remove();
  }

  if (peers[socketId]) {

    peers[socketId].close();

    delete peers[socketId];

  }

});