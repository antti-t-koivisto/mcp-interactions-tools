// Extract the HTML from the built mcp-server.js by intercepting the resource handler
const fs = require('fs');
const code = fs.readFileSync('out/mcp-server.js', 'utf-8');

// Find the HTML by locating the buildOptionPickerHtml function output
// The built code does: var optionPickerHtml = buildOptionPickerHtml();
// Let's find where the HTML starts and ends in the concatenation

// Instead, let's just run the function in isolation.
// Extract the function from the built code and execute it.
const fnStart = code.indexOf('function buildOptionPickerHtml()');
const fnEnd = code.indexOf('var optionPickerHtml = buildOptionPickerHtml()');

if (fnStart === -1 || fnEnd === -1) {
  console.log('Could not find function boundaries');
  console.log('fnStart:', fnStart, 'fnEnd:', fnEnd);

  // Try alternative: maybe esbuild renamed it
  const alt = code.indexOf('buildOptionPickerHtml');
  console.log('First occurrence of buildOptionPickerHtml:', alt);
  if (alt > -1) {
    console.log('Context:', code.substring(alt - 50, alt + 100));
  }
  process.exit(1);
}

// Extract the function body
const fnCode = code.substring(fnStart, fnEnd);

// Also need the APP_SDK_BUNDLE value - it's already been inlined by esbuild
// The function should work standalone since APP_SDK_BUNDLE was replaced with a string literal
try {
  // Create a function from the extracted code and call it
  const wrappedCode = fnCode + '\nreturn buildOptionPickerHtml();';
  const fn = new Function(wrappedCode);
  const html = fn();

  // Write the HTML to a file so we can inspect it
  fs.writeFileSync('out/debug-output.html', html);
  console.log('HTML written to out/debug-output.html');
  console.log('HTML length:', html.length);

  // Check key elements
  console.log('\nContains confirm-row div:', html.includes('id="confirmRow"'));
  console.log('Contains confirm-btn button:', html.includes('id="confirmBtn"'));
  console.log('Contains confirmSelection function:', html.includes('confirmSelection'));
  console.log('Contains addEventListener for confirmBtn:', html.includes("confirmBtn.addEventListener"));
  console.log('Contains second <script> tag:', (html.match(/<script>/g) || []).length);
  console.log('Contains App class usage:', html.includes('new App('));
  console.log('Contains ontoolinput:', html.includes('ontoolinput'));

  // Check for syntax errors in the JS by looking for obvious issues
  const scriptBlocks = html.split('<script>').slice(1);
  console.log('\nNumber of <script> blocks:', scriptBlocks.length);
  for (let i = 0; i < scriptBlocks.length; i++) {
    const block = scriptBlocks[i].split('</script>')[0];
    console.log('Script block', i + 1, 'length:', block.length);
    if (i === 0) {
      // SDK block - check it ends properly
      console.log('  SDK block ends with:', JSON.stringify(block.slice(-100)));
    }
    if (i === 1) {
      // App logic block - check it starts properly
      console.log('  App block starts with:', JSON.stringify(block.substring(0, 100)));
    }
  }
} catch (e) {
  console.error('Error executing function:', e.message);
}
