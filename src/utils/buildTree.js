function buildTree(items, parentKey = 'parent') {
  const map = new Map();
  const roots = [];
  items.forEach((item) => map.set(String(item._id), { ...item, children: [] }));
  map.forEach((node) => {
    const pid = node[parentKey] ? String(node[parentKey]) : null;
    if (pid && map.has(pid)) map.get(pid).children.push(node);
    else roots.push(node);
  });
  const sortRec = (nodes) => {
    nodes.sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name));
    nodes.forEach((n) => sortRec(n.children));
    return nodes;
  };
  return sortRec(roots);
}

module.exports = buildTree;
