function stripTags(html = '') {
  return String(html).replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}

function countWords(html = '') {
  const text = stripTags(html);
  return text ? text.split(' ').length : 0;
}

function readingTime(html = '', wpm = 230) {
  const words = countWords(html);
  return { words, minutes: Math.max(1, Math.round(words / wpm)) };
}

module.exports = { readingTime, countWords, stripTags };
