/**
 * Update `from` in place to match `to`. Elements that are still there are kept,
 * so CSS transitions, running animations and keyboard focus carry on.
 */
export function morph(from, to) {
  for (const { name } of [...from.attributes]) if (!to.hasAttribute(name)) from.removeAttribute(name);
  for (const { name, value } of to.attributes) if (from.getAttribute(name) !== value) from.setAttribute(name, value);

  const old = [...from.childNodes];
  const fresh = [...to.childNodes];
  fresh.forEach((next, i) => {
    const current = old[i];
    if (!current) from.append(next);
    else if (!sameNode(current, next)) current.replaceWith(next);
    else if (current.nodeType === Node.ELEMENT_NODE) morph(current, next);
    else if (current.data !== next.data) current.data = next.data;
  });
  old.slice(fresh.length).forEach((node) => node.remove());
}

function sameNode(a, b) {
  return a.nodeName === b.nodeName && a.dataset?.key === b.dataset?.key;
}

export function parse(html) {
  const template = document.createElement("template");
  template.innerHTML = html.trim();
  return template.content.firstElementChild;
}
