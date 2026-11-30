const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Use PowerShell to unzip and extract document.xml
const docxPath = 'z:/All/MyProject/Theory/Делегированные задачи.docx';
const tempDir = 'z:/All/MyProject/Theory/_temp_extract';

// Clean up if exists
try { fs.rmSync(tempDir, { recursive: true }); } catch(e) {}
fs.mkdirSync(tempDir, { recursive: true });

// Copy docx as zip and extract
const zipPath = path.join(tempDir, 'doc.zip');
fs.copyFileSync(docxPath, zipPath);

execSync(`powershell -Command "Expand-Archive -Path '${zipPath}' -DestinationPath '${tempDir}/out' -Force"`, { encoding: 'utf8' });

const xml = fs.readFileSync(path.join(tempDir, 'out', 'word', 'document.xml'), 'utf8');
const text = xml.replace(/<[^>]+>/g, '\n').replace(/\n+/g, '\n').trim();
fs.writeFileSync('z:/All/MyProject/Theory/tasks_full.txt', text, 'utf8');
console.log('Done, length:', text.length);

// Clean up
fs.rmSync(tempDir, { recursive: true });
