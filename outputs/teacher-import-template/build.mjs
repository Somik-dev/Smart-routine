import fs from 'node:fs/promises';
import { FileBlob, SpreadsheetFile, Workbook } from '@oai/artifact-tool';
const templatePath = 'C:/Users/user/Downloads/teacher-template(1).xlsx';
const sourceCsvPath = 'E:/smart-routine/teacher-import-kurigramgc.csv';
const outputPath = 'E:/smart-routine/outputs/teacher-import-template/teacher-import-kurigramgc-demo.xlsx';
const workbook = await SpreadsheetFile.importXlsx(await FileBlob.load(templatePath));
const sheet = workbook.worksheets.getItem('Teachers');
const templateHeaders = sheet.getRange('A1:N1').values[0].map((value) => String(value ?? '').trim());
const csvText = (await fs.readFile(sourceCsvPath, 'utf8')).replace(/^\uFEFF/, '');
const source = await Workbook.fromCSV(csvText, { sheetName: 'Teachers' });
const sourceSheet = source.worksheets.getItem('Teachers');
const sourceRows = sourceSheet.getUsedRange().values;
const sourceHeaders = sourceRows[0].map((value) => String(value ?? '').trim());
const records = sourceRows.slice(1).filter((row) => row.some((cell) => String(cell ?? '').trim()));
if (templateHeaders.join('|') !== ['name','designation','department','code','batch','pds','phone','district','joiningDate','postingInfo','employmentStatus','imageUrl','birthDate','prlDate'].join('|')) throw new Error('Template column order does not match the expected teacher import format.');
if (!sourceHeaders.includes('name') || !sourceHeaders.includes('designation') || !sourceHeaders.includes('department')) throw new Error('Source data is missing a required teacher column.');
const outputRows = records.map((row, index) => {
  const record = Object.fromEntries(sourceHeaders.map((header, index) => [header, row[index] ?? '']));
  const serial = String(index + 1).padStart(3, '0');
  record.department = `[DEMO] ${record.department}`;
  Object.assign(record, {
    code: `DEMO-TCH-${serial}`,
    batch: `DEMO-BATCH-${serial}`,
    pds: `DEMO-PDS-${serial}`,
    phone: `000000000${index + 1}`,
    district: 'ডেমো জেলা',
    joiningDate: '2099-01-01',
    postingInfo: 'DEMO DATA ONLY - Replace with verified information',
    employmentStatus: 'active',
    imageUrl: `https://example.invalid/demo-teacher-${serial}.png`,
    birthDate: '1900-01-01',
    prlDate: '2099-01-01',
  });
  return templateHeaders.map((header) => record[header] ?? '');
});
sheet.getRange('A2').writeValues(outputRows);
const widths = [30,24,30,12,12,12,16,16,16,18,18,30,14,14];
widths.forEach((width, index) => { const col = String.fromCharCode(65 + index); sheet.getRange(col + "1:" + col + "32").format.columnWidth = width; });
sheet.getRange('A2:N32').format.rowHeight = 20;
workbook.recalculate();
const check = await workbook.inspect({kind:'table,region',sheetId:'Teachers',range:'A1:N32',maxChars:6000,tableMaxRows:6,tableMaxCols:14,tableMaxCellChars:60});
console.log(check.ndjson);
const preview = await workbook.render({sheetName:'Teachers',range:'A1:N16',scale:1,format:'png'});
await fs.writeFile('E:/smart-routine/outputs/teacher-import-template/teacher-import-preview.png',new Uint8Array(await preview.arrayBuffer()));
const xlsx = await SpreadsheetFile.exportXlsx(workbook);
await xlsx.save(outputPath);
console.log(`SAVED ${outputPath} ROWS ${outputRows.length}`);






