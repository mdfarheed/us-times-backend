const { stripTags } = require('./readingTime');

function excerpt(html = '', length = 160) {
  const text = stripTags(html);
  if (text.length <= length) return text;
  return `${text.slice(0, length).replace(/\s+\S*$/, '')}…`;
}

module.exports = excerpt;
