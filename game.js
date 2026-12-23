(function () {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const wrap = document.getElementById("canvasWrap");
  const map = window.MapConfig;
  const rooms = window.Rooms;
  const image = new Image();
  const playerSprite = new Image();
  playerSprite.src = "assets/player.png";

  const state = {
    player: { x:map.start.x, y:map.start.y, dir:"down", moving:false, frame:0 },
    keys: {},
    camera: { x:0, y:0, zoom:1 },
    overview: false,
    destination: null,
    path: [],
    arrived: false,
    pathTimer: 0,
    lastTime:0
  };

  function resize() {
    const rect = wrap.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    canvas.style.width = rect.width + "px";
    canvas.style.height = rect.height + "px";
    ctx.setTransform(dpr,0,0,dpr,0,0);
  }

  function updateCamera() {
    const rect = wrap.getBoundingClientRect();
    if (state.overview) {
      state.camera.zoom = Math.min(rect.width / map.width, rect.height / map.height);
      state.camera.x = (rect.width - map.width * state.camera.zoom) / 2;
      state.camera.y = (rect.height - map.height * state.camera.zoom) / 2;
      return;
    }
    state.camera.zoom = Math.max(rect.width / 560, rect.height / 600);
    state.camera.zoom = Math.max(0.88, Math.min(1.55, state.camera.zoom));
    const px = rect.width / 2 - state.player.x * state.camera.zoom;
    const py = rect.height / 2 - state.player.y * state.camera.zoom;
    state.camera.x = Math.min(0, Math.max(rect.width - map.width * state.camera.zoom, px));
    state.camera.y = Math.min(0, Math.max(rect.height - map.height * state.camera.zoom, py));
  }

  function isBlocked(x,y) {
    const radius = 9;
    const points = [
      [x-radius,y-radius],[x+radius,y-radius],
      [x-radius,y+radius],[x+radius,y+radius],
      [x,y-radius],[x,y+radius],[x-radius,y],[x+radius,y]
    ];
    return points.some(p => !window.Navigation.isWalkablePoint(p[0],p[1]));
  }

  function tryMove(dx,dy,dt) {
    const speed = 105;
    const amount = speed * dt;
    const nextX = state.player.x + dx * amount;
    const nextY = state.player.y + dy * amount;
    if (!isBlocked(nextX,state.player.y)) state.player.x = nextX;
    if (!isBlocked(state.player.x,nextY)) state.player.y = nextY;
  }

  function update(dt) {
    let dx = 0, dy = 0;
    if (state.keys.ArrowLeft || state.keys.a) dx -= 1;
    if (state.keys.ArrowRight || state.keys.d) dx += 1;
    if (state.keys.ArrowUp || state.keys.w) dy -= 1;
    if (state.keys.ArrowDown || state.keys.s) dy += 1;

    state.player.moving = dx !== 0 || dy !== 0;
    if (state.player.moving) {
      const length = Math.hypot(dx,dy);
      dx /= length; dy /= length;
      if (Math.abs(dx) > Math.abs(dy)) state.player.dir = dx < 0 ? "left" : "right";
      else state.player.dir = dy < 0 ? "up" : "down";
      tryMove(dx,dy,dt);
      state.player.frame += dt * 8;
    } else {
      state.player.frame = 0;
    }

    updateCamera();
    updateLocation();

    if (state.destination) {
      state.pathTimer += dt;
      if (state.pathTimer >= 0.5) {
        state.pathTimer = 0;
        state.path = window.Navigation.findPath(state.player,state.destination) || [];
      }
      const distance = Math.hypot(state.destination.x-state.player.x, state.destination.y-state.player.y);
      const hint = document.getElementById("destinationHint");
      if (distance < 45 && !state.arrived) {
        hint.textContent = "목적지에 도착했습니다.";
        showToast(`${state.destination.name}에 도착했습니다!`);
        state.arrived = true;
      } else if (distance < 120) {
        hint.textContent = "목적지가 가까이 있습니다.";
      } else {
        hint.textContent = `약 ${Math.round(distance)}픽셀 남았습니다.`;
      }
    }
  }

  function updateLocation() {
    let nearest = null;
    let nearestDistance = 32;
    for (const room of rooms) {
      const distance = Math.hypot(room.x-state.player.x, room.y-state.player.y);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = room;
      }
    }

    const text = nearest ? nearest.name : getGeneralLocation();
    document.getElementById("positionText").textContent = `현재 위치: ${text}`;
    const badge = document.getElementById("areaBadge");
    if (nearest) {
      badge.textContent = `${nearest.name} · ${nearest.floor}`;
      badge.classList.add("show");
    } else {
      badge.classList.remove("show");
    }
  }

  function getGeneralLocation() {
    const y = state.player.y;
    if (y > 830) return "정문";
    if (y > 700) return "운동장 방향 복도";
    if (y > 570) return "1층 복도";
    if (y > 440) return "2층 복도";
    if (y > 310) return "3층 복도";
    if (y > 180) return "4층 복도";
    return "5층 복도";
  }

  function draw() {
    const rect = wrap.getBoundingClientRect();
    ctx.clearRect(0,0,rect.width,rect.height);
    ctx.save();
    ctx.translate(state.camera.x,state.camera.y);
    ctx.scale(state.camera.zoom,state.camera.zoom);
    if (image.complete) ctx.drawImage(image,0,0,map.width,map.height);
    else {
      ctx.fillStyle="#dfe8e5";
      ctx.fillRect(0,0,map.width,map.height);
    }

    drawPath();
    drawDestination();
    drawPlayer();
    ctx.restore();
  }

  function drawPath() {
    if (!state.path || state.path.length < 2) return;
    ctx.save();
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.setLineDash([10,7]);
    ctx.strokeStyle = "rgba(239,142,91,.95)";
    ctx.beginPath();
    ctx.moveTo(state.path[0].x,state.path[0].y);
    for (let i=1;i<state.path.length;i++) ctx.lineTo(state.path[i].x,state.path[i].y);
    ctx.stroke();
    ctx.restore();
  }

  function drawDestination() {
    if (!state.destination) return;
    ctx.save();
    ctx.translate(state.destination.x,state.destination.y);
    ctx.fillStyle = "#63b69a";
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0,0,13,0,Math.PI*2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 16px Malgun Gothic";
    ctx.textAlign="center";
    ctx.fillText("!",0,6);
    ctx.restore();
  }

  function drawPlayer() {
    const p = state.player;
    ctx.save();
    ctx.translate(p.x,p.y);
    const bob = p.moving ? Math.round(Math.sin(p.frame) * 1.5) : 0;
    ctx.translate(0,bob);

    ctx.fillStyle = "rgba(31,42,68,.18)";
    ctx.beginPath();
    ctx.ellipse(0,10,10,4,0,0,Math.PI*2);
    ctx.fill();

    ctx.imageSmoothingEnabled = false;
    if (playerSprite.complete) {
      if (p.dir === "left") ctx.scale(-1,1);
      ctx.drawImage(playerSprite,-16,-38,32,44);
    } else {
      ctx.fillStyle = "#4d82d6";
      ctx.beginPath();
      ctx.arc(0,-8,12,0,Math.PI*2);
      ctx.fill();
    }
    ctx.restore();
  }

  function showToast(text) {
    const toast = document.getElementById("arrivalToast");
    toast.textContent = text;
    toast.classList.add("show");
    setTimeout(() => toast.classList.remove("show"), 2600);
  }

  function selectRoom(room) {
    state.destination = room;
    state.arrived = false;
    state.path = window.Navigation.findPath(state.player,room) || [];
    document.getElementById("destinationCard").hidden = false;
    document.getElementById("destinationName").textContent = `${room.name} (${room.floor})`;
    document.getElementById("destinationHint").textContent = "지도 위 주황색 선을 따라 이동하세요.";
  }

  function clearDestination() {
    state.destination = null;
    state.path = [];
    state.arrived = false;
    document.getElementById("destinationCard").hidden = true;
  }

  function renderResults(query="") {
    const result = document.getElementById("searchResults");
    const normalized = query.trim().toLowerCase();
    const matches = rooms.filter(room =>
      !normalized ||
      `${room.name} ${room.id} ${room.floor} ${room.keywords}`.toLowerCase().includes(normalized)
    ).slice(0,30);

    result.innerHTML = matches.map((room,index) =>
      `<button class="room-result" type="button" data-index="${rooms.indexOf(room)}">
        <span class="room-result-icon">${room.icon}</span>
        <span><b>${room.name}</b><small>${room.floor} · ${room.id}</small></span>
      </button>`
    ).join("") || `<div style="padding:16px;color:#68738b;font-size:13px">검색 결과가 없습니다.</div>`;

    result.querySelectorAll(".room-result").forEach(button => {
      button.addEventListener("click", () => selectRoom(rooms[Number(button.dataset.index)]));
    });
  }

  window.addEventListener("resize",resize);
  window.addEventListener("keydown",event => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","w","a","s","d"].includes(key)) event.preventDefault();
    state.keys[key] = true;
    if (key === "m") state.overview = !state.overview;
    if (key === "Escape") clearDestination();
  });
  window.addEventListener("keyup",event => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    state.keys[key] = false;
  });

  document.getElementById("roomSearch").addEventListener("input",event => renderResults(event.target.value));
  document.getElementById("clearDestination").addEventListener("click",clearDestination);

  function loop(time) {
    const dt = Math.min((time-state.lastTime)/1000 || 0,0.04);
    state.lastTime = time;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  image.onload = () => { resize(); updateCamera(); renderResults(); requestAnimationFrame(loop); };
  image.onerror = () => {
    document.getElementById("areaBadge").textContent = "지도 이미지를 불러올 수 없습니다";
    document.getElementById("areaBadge").classList.add("show");
  };
  image.src = map.image;
})();
