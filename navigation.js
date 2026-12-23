(function () {
  const map = window.MapConfig;
  const step = 16;
  const cols = Math.ceil(map.width / step);
  const rows = Math.ceil(map.height / step);

  function isWalkablePoint(x, y) {
    if (x < 0 || y < 0 || x >= map.width || y >= map.height) return false;
    return map.walkableRects.some(r => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
  }

  function findPath(start, goal) {
    const sx = Math.max(0, Math.min(cols - 1, Math.round(start.x / step)));
    const sy = Math.max(0, Math.min(rows - 1, Math.round(start.y / step)));
    let gx = Math.max(0, Math.min(cols - 1, Math.round(goal.x / step)));
    let gy = Math.max(0, Math.min(rows - 1, Math.round(goal.y / step)));

    if (!isWalkablePoint(gx * step, gy * step)) {
      let nearest = null;
      let nearestDistance = Infinity;
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          if (!isWalkablePoint(x * step, y * step)) continue;
          const distance = Math.hypot(x - gx, y - gy);
          if (distance < nearestDistance) {
            nearestDistance = distance;
            nearest = { x, y };
          }
        }
      }
      if (nearest) { gx = nearest.x; gy = nearest.y; }
    }

    const open = [{ x:sx, y:sy, g:0, f:Math.hypot(sx-gx, sy-gy), parent:null }];
    const closed = new Set();
    const key = (x,y) => `${x},${y}`;

    while (open.length) {
      open.sort((a,b) => a.f-b.f);
      const current = open.shift();
      const currentKey = key(current.x, current.y);
      if (closed.has(currentKey)) continue;

      if (current.x === gx && current.y === gy) {
        const path = [];
        let node = current;
        while (node) {
          path.push({ x:node.x * step, y:node.y * step });
          node = node.parent;
        }
        return path.reverse();
      }

      closed.add(currentKey);
      for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        const x = current.x + dx;
        const y = current.y + dy;
        if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
        if (closed.has(key(x,y)) || !isWalkablePoint(x * step, y * step)) continue;
        const g = current.g + 1;
        open.push({
          x,y,g,
          f:g + Math.hypot(x-gx,y-gy),
          parent:current
        });
      }
    }
    return null;
  }

  window.Navigation = { findPath, isWalkablePoint, step };
})();
