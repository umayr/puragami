import { defineConfig, devices } from '@playwright/test';
const baseURL=process.env.PLAYWRIGHT_BASE_URL||'http://127.0.0.1:5173';
export default defineConfig({
  testDir:'./e2e',fullyParallel:false,workers:1,timeout:30000,expect:{timeout:10000},
  use:{baseURL,viewport:{width:1440,height:1000},trace:'retain-on-failure',screenshot:'only-on-failure'},
  projects:[
    {name:'chromium',use:{...devices['Desktop Chrome'],viewport:{width:1440,height:1000},launchOptions:{args:['--use-gl=angle','--use-angle=swiftshader','--enable-webgl']}}},
    {name:'firefox',use:{...devices['Desktop Firefox'],viewport:{width:1440,height:1000}}},
    {name:'webkit',use:{...devices['Desktop Safari'],viewport:{width:1440,height:1000}}},
  ],
  reporter:[['list'],['html',{open:'never'}]],
  webServer:process.env.PLAYWRIGHT_BASE_URL?undefined:{command:'npm run dev -- --port 5173 --strictPort',url:baseURL,reuseExistingServer:!process.env.CI,timeout:30000}
});
