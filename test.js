require("node:child_process").execFileSync(process.execPath,[require.resolve("./run-tests.cjs")],{stdio:"inherit",windowsHide:true});
