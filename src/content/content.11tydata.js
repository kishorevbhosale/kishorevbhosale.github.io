import sections from '../_data/sections.js';

const sectionIds = new Set(sections.map((s) => s.id));

export default {
  layout: 'layouts/article.njk',
  tags: ['article'],
  date: 'git Last Modified',
  eleventyComputed: {
    // src/content/java/oop.html -> /java/oop/
    permalink: (data) => `${data.page.filePathStem.replace(/^\/content/, '')}/`,
    sectionId: (data) => {
      const id = data.page.filePathStem.split('/')[2];
      return sectionIds.has(id) ? id : null;
    },
  },
};
