const fs = require('fs');

function walk(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach(function(file) {
    file = dir + '/' + file;
    const stat = fs.statSync(file);
    if (stat && stat.isDirectory()) { 
      results = results.concat(walk(file));
    } else { 
      if (file.endsWith('.js') || file.endsWith('.ts') || file.endsWith('.d.ts') || file.endsWith('.mjs') || file.endsWith('.cjs')) {
        results.push(file);
      }
    }
  });
  return results;
}

const dir = 'c:/Users/Admin/Downloads/ChallengeTracker (3)/Teams AI Assistant/TeamAiEmbed/TeamsAIEmbed/node_modules/@langchain';
const files = walk(dir);

files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  if (content.includes('zod/v4')) {
    content = content.replace(/zod\/v4/g, 'zod');
    fs.writeFileSync(file, content);
    console.log(`Patched ${file}`);
  }
});
