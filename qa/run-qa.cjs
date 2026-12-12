const { app, BrowserWindow, ipcMain } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

ipcMain.handle('branesti:saveGameJson', async () => true);
ipcMain.handle('branesti:setFullscreen', async (_e, enabled) => Boolean(enabled));
ipcMain.handle('branesti:toggleFullscreen', async () => false);

app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-webgl');

const OUT_DIR = path.join(process.cwd(), 'qa', 'screenshots');
fs.mkdirSync(OUT_DIR, { recursive: true });

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function flushFrames(win, count = 5) {
  await win.webContents.executeJavaScript(`
    new Promise((resolve) => {
      let left = ${count};
      const step = () => {
        if (--left <= 0) resolve(true);
        else requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  `);
}

async function snap(win, filename) {
  await flushFrames(win, 5);
  await wait(250);
  const img = await win.webContents.capturePage();
  const full = path.join(OUT_DIR, filename);
  fs.writeFileSync(full, img.toPNG());
  console.log(`[QA] Captured ${filename}`);
}

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 1280,
    height: 720,
    show: true,
    backgroundColor: '#080a0f',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(process.cwd(), 'electron', 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const consoleErrors = [];
  win.webContents.on('console-message', (_e, level, message) => {
    if (level >= 3) consoleErrors.push(message);
  });
  win.webContents.on('render-process-gone', (_e, details) => {
    consoleErrors.push(`Renderer gone: ${JSON.stringify(details)}`);
  });

  const indexPath = path.join(process.cwd(), 'dist', 'index.html');
  await win.loadFile(indexPath, { query: { qa: '1' } });

  let ready = false;
  for (let i = 0; i < 60; i++) {
    ready = await win.webContents.executeJavaScript('Boolean(window.__BRANESTI_QA__)');
    if (ready) break;
    await wait(250);
  }
  if (!ready) {
    console.error('[QA] Timed out waiting for __BRANESTI_QA__');
    app.exit(1);
    return;
  }

  const desktopBridgeOk = await win.webContents.executeJavaScript(
    'Boolean(window.desktopAPI && window.desktopAPI.isDesktop && typeof window.desktopAPI.savePhotoToDesktop === "function")'
  );
  console.log('[QA] desktopAPI bridge:', desktopBridgeOk);

  // 0a. Live 3D Persistent Main Character Creator (auto-opened on fresh profile)
  await wait(800);
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.openCharacterCreator()');
  await wait(550);
  await flushFrames(win, 10);
  await snap(win, '25_character_creator_3d.png');
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.closeCharacterCreator()');
  await flushFrames(win, 6);

  // 0b. Atmospheric Horror Main Menu over live midnight sodium-lit Branesti street
  await wait(350);
  await flushFrames(win, 8);
  await snap(win, '00_main_menu_horror.png');

  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.startPlayableRun("infinite")');
  await flushFrames(win, 10);

  // 1. Parcul Branesti at night (21:15) WITH redesigned 3D tactical flashlight ON + glowing sodium lamps + Minimap
  await win.webContents.executeJavaScript(`
    window.__BRANESTI_QA__.setTime(1, 21.25);
    window.__BRANESTI_QA__.setWeather("senin");
    window.__BRANESTI_QA__.teleportToLandmark("parc", 3.5, 16.5, true);
  `);
  await flushFrames(win, 12);
  const metricsParc = await win.webContents.executeJavaScript('window.__BRANESTI_QA__.getMetrics()');
  await snap(win, '01_parcul_branesti_dusk.png');

  // 13. Detailed 3D NPC Tanasescu David (with camp lantern) + Dialogue Card + Glowing Sodium Lamps & Minimap
  await win.webContents.executeJavaScript(`
    window.__BRANESTI_QA__.setTime(1, 21.4);
    window.__BRANESTI_QA__.setWeather("innorat");
    window.__BRANESTI_QA__.teleportToLandmark("parc", 2.2, 12.8, true);
    window.__BRANESTI_QA__.talkNearestNpc();
  `);
  await flushFrames(win, 8);
  await snap(win, '13_npc_dialogue_and_minimap.png');

  // Verify dialogue closes cleanly (and stays closed when entering car)
  await win.webContents.executeJavaScript(`
    window.__BRANESTI_QA__.closeDialogue();
    document.querySelectorAll(".toast-item").forEach(e => e.remove());
    window.__BRANESTI_QA__.setTime(1, 21.5);
    window.__BRANESTI_QA__.enterCar("cockpit");
  `);
  await flushFrames(win, 8);
  await snap(win, '11_vehicle_cockpit_interior.png');
  await win.webContents.executeJavaScript(`
    window.__BRANESTI_QA__.exitCar();
  `);
  await flushFrames(win, 4);

  // 12. Interactive Inventory & Item Inspector
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.openInventory()');
  await snap(win, '12_inventory_interactive.png');
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.closeInventory()');
  await flushFrames(win, 4);

  // 2. DN3 at night with glowing orange sodium streetlamps, wet asphalt reflections & parked car
  await win.webContents.executeJavaScript(`
    window.__BRANESTI_QA__.setTime(1, 21.8);
    window.__BRANESTI_QA__.setWeather("innorat");
    window.__BRANESTI_QA__.teleportToLandmark("parc", 14, 22, false);
  `);
  await flushFrames(win, 8);
  await snap(win, '02_dn3_osm_street_sign_ilfov.png');

  // 14. Nocturnal DN3 avenue glowing with orange sodium streetlamps, volumetric cones, warm lit windows & wet asphalt
  await win.webContents.executeJavaScript(`
    window.__BRANESTI_QA__.setTime(1, 22.1);
    window.__BRANESTI_QA__.setWeather("innorat");
    window.__BRANESTI_QA__.teleport(-95, 24, -1.25, -0.02);
  `);
  await flushFrames(win, 8);
  await snap(win, '14_detailed_houses_daylight.png');

  // 15. Interactive Keypad Safe Mini-Game & Lore Note Reader verification
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.openSampleKeypad()');
  await snap(win, '15_interactive_keypad_safe.png');
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.closeSampleKeypad()');
  await flushFrames(win, 3);
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.openSampleNote()');
  await snap(win, '16_lore_note_reader.png');
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.closeSampleNote()');
  await flushFrames(win, 4);

  // 17. Interactive In-Game Survival Guide [H]
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.openGuide()');
  await snap(win, '17_survival_guide.png');
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.closeGuide()');
  await flushFrames(win, 4);

  // 18. Fully Decorated Safe House Interior (parquet, rug, curtains, dining set, CRT TV, painting, sculpted 3D bed)
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.enterFirstSafeHouse()');
  await wait(350);
  await flushFrames(win, 6);
  const metricsInterior = await win.webContents.executeJavaScript('window.__BRANESTI_QA__.getMetrics()');
  await snap(win, '18_safehouse_bed_interior.png');
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.exitInterior()');
  await wait(350);
  await flushFrames(win, 4);

  // 19. Hefty NPC Mircea Cimpoeas & dialogue
  await win.webContents.executeJavaScript(`
    window.__BRANESTI_QA__.setTime(1, 21.6);
    window.__BRANESTI_QA__.setWeather("senin");
    window.__BRANESTI_QA__.teleportToNpc("mircea_cimpoeas");
    window.__BRANESTI_QA__.talkNearestNpc();
  `);
  await flushFrames(win, 8);
  await snap(win, '19_mircea_cimpoeas_npc.png');

  // 20. Boss NPC Comisar-Sef Mihai Postolache (gold epaulets, aviator shades, VIP pass)
  await win.webContents.executeJavaScript(`
    window.__BRANESTI_QA__.closeDialogue();
    window.__BRANESTI_QA__.teleportToNpc("mihai_postolache");
    window.__BRANESTI_QA__.talkNearestNpc();
  `);
  await flushFrames(win, 8);
  await snap(win, '20_comisar_mihai_postolache.png');

  // 21. Special Hour Challenge: "Anca balloon challenge" (Anca + 6 glowing balloons + HUD banner + sky beacon)
  await win.webContents.executeJavaScript(`
    window.__BRANESTI_QA__.closeDialogue();
    document.querySelectorAll(".toast-item").forEach(e => e.remove());
    window.__BRANESTI_QA__.spawnSpecialEvent("anca_balloons");
    window.__BRANESTI_QA__.teleportToSpecialEvent();
  `);
  await flushFrames(win, 10);
  const metricsEvent = await win.webContents.executeJavaScript('window.__BRANESTI_QA__.getMetrics()');
  await snap(win, '21_anca_balloons_special_event.png');

  // Pop all 6 balloons to verify reward & zero runtime errors
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.popAllBalloonsTest()');
  await flushFrames(win, 6);

  // 22. Special Event: "photograph Chioara" (Glass-eyed ghost + redesigned HUD)
  await win.webContents.executeJavaScript(`
    document.querySelectorAll(".toast-item").forEach(e => e.remove());
    window.__BRANESTI_QA__.spawnSpecialEvent("fa_i_poza_chioarei");
    window.__BRANESTI_QA__.teleportToSpecialEvent();
  `);
  await flushFrames(win, 10);
  await snap(win, '22_chioara_glass_eye_event.png');

  // 23. Authentic Police Romana officer (Agent Alexandru Gogoasa) laughing when you ask for help
  await win.webContents.executeJavaScript(`
    document.querySelectorAll(".toast-item").forEach(e => e.remove());
    window.__BRANESTI_QA__.teleportToOfficer(0);
    window.__BRANESTI_QA__.askNearestOfficerHelp();
  `);
  await flushFrames(win, 8);
  await snap(win, '23_politia_romana_ask_help.png');

  // 24. Redesigned Field-Pack Inventory - Upgrade-uri (Lv. 1-5) Tab
  await win.webContents.executeJavaScript(`
    window.__BRANESTI_QA__.giveWeaponsTest("pusca_ar");
    window.__BRANESTI_QA__.openInventoryTab("upgrades");
  `);
  await snap(win, '24_upgrades_lv5_tab.png');
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.closeInventory()');
  await flushFrames(win, 4);

  // 26. 3D Assault Rifle AR + Tactical Ammo HUD + Suggestive Oliver Varga Leonard in rolling mist
  await win.webContents.executeJavaScript(`
    document.querySelectorAll(".toast-item").forEach(e => e.remove());
    window.__BRANESTI_QA__.setTime(2, 22.15);
    window.__BRANESTI_QA__.setWeather("ceata");
    window.__BRANESTI_QA__.teleportToLandmark("primarie", 0, 26, true);
    window.__BRANESTI_QA__.spawnPandarInFront(14);
    window.__BRANESTI_QA__.giveWeaponsTest("pusca_ar");
  `);
  await flushFrames(win, 10);
  await snap(win, '26_ar_rifle_and_oliver_combat.png');

  // 26b. 3D 12G Pump-Action Shotgun
  await win.webContents.executeJavaScript(`
    window.__BRANESTI_QA__.giveWeaponsTest("pusca_pompa");
  `);
  await flushFrames(win, 8);
  await snap(win, '26b_shotgun_12g_combat.png');

  // 27. 3D Pistol 9mm + Neighborhood Blackout Night (power blackout) + 3-Day Wanted Banner
  await win.webContents.executeJavaScript(`
    document.querySelectorAll(".toast-item").forEach(e => e.remove());
    window.__BRANESTI_QA__.giveWeaponsTest("pistol_9mm");
    window.__BRANESTI_QA__.setBlackoutNightTest(true);
    window.__BRANESTI_QA__.triggerWantedTest(3);
  `);
  await flushFrames(win, 8);
  await snap(win, '27_pistol_blackout_wanted.png');

  // 28. GTA 5-Style Interactive Smartphone Calls (112 Police Backup + 3 Endings) during Blackout Night
  await win.webContents.executeJavaScript(`
    document.querySelectorAll(".toast-item").forEach(e => e.remove());
    window.__BRANESTI_QA__.openPhone("calls");
  `);
  await snap(win, '28_gta_phone_112_blackout.png');
  await win.webContents.executeJavaScript(`
    window.__BRANESTI_QA__.closePhone();
    window.__BRANESTI_QA__.setBlackoutNightTest(false);
  `);
  await flushFrames(win, 4);

  // 29. Home Base ("Home Base") & 40-Slot Personal Vault Modal
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.openHomeVaultTest()');
  await snap(win, '29_home_base_40slot_vault.png');
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.closeHomeVaultTest()');
  await flushFrames(win, 4);

  // 30. Police Station Armory Rack (Postul de Police)
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.enterPoliceStationTest()');
  await wait(350);
  await flushFrames(win, 8);
  await snap(win, '30_police_station_armory.png');
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.exitInterior()');
  await wait(350);
  await flushFrames(win, 4);

  // 31. NPC Branching Choices ([1]/[2]) on Tanasescu David
  await win.webContents.executeJavaScript(`
    document.querySelectorAll(".toast-item").forEach(e => e.remove());
    window.__BRANESTI_QA__.teleportToNpc("tanasescu_david");
    window.__BRANESTI_QA__.talkNearestNpc();
    window.__BRANESTI_QA__.talkNearestNpc();
    window.__BRANESTI_QA__.talkNearestNpc();
    window.__BRANESTI_QA__.talkNearestNpc();
  `);
  await flushFrames(win, 8);
  await snap(win, '31_npc_branching_choices.png');
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.closeDialogue()');
  await flushFrames(win, 4);

  // 32. Full-screen interactive Branesti map ([M])
  await win.webContents.executeJavaScript(`
    window.__BRANESTI_QA__.giveAllClues();
    document.querySelectorAll(".toast-item").forEach(e => e.remove());
    window.__BRANESTI_QA__.openFullMapTest();
  `);
  await flushFrames(win, 8);
  await snap(win, '32_full_map_m_branesti.png');
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.closeFullMapTest()');
  await flushFrames(win, 4);

  // 39. Mircea Cimpoeas Buy/Sell Shop (Lei currency)
  await win.webContents.executeJavaScript(`
    document.querySelectorAll(".toast-item").forEach(e => e.remove());
    window.__BRANESTI_QA__.openShopTest("mircea");
  `);
  await flushFrames(win, 6);
  await snap(win, '39_mircea_cimpoeas_shop_lei.png');
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.closeShopTest()');
  await flushFrames(win, 4);

  // 40. Connect-R at station Branesti-Sat CFR (Amsterdam dialogue)
  await win.webContents.executeJavaScript(`
    document.querySelectorAll(".toast-item").forEach(e => e.remove());
    window.__BRANESTI_QA__.teleportToNpc("connect_r");
    window.__BRANESTI_QA__.talkNearestNpc();
    window.__BRANESTI_QA__.talkNearestNpc();
    window.__BRANESTI_QA__.talkNearestNpc();
  `);
  await flushFrames(win, 8);
  await snap(win, '40_connect_r_gara_branesti.png');
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.closeDialogue()');
  await flushFrames(win, 4);

  // 41. Connect-R platform stand
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.openShopTest("connect_r")');
  await flushFrames(win, 6);
  await snap(win, '41_connect_r_shop_amsterdam.png');
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.closeShopTest()');
  await flushFrames(win, 4);

  // 42. Smoke Joint Amsterdam + Live psychedelic shader & 3D hand smoke
  await win.webContents.executeJavaScript(`
    window.__BRANESTI_QA__.smokeJointTest();
  `);
  await flushFrames(win, 10);
  await snap(win, '42_amsterdam_high_shader_fx.png');

  // 43. 3D Lit Cigarette in hand + glowing ember & exhale smoke cloud
  await win.webContents.executeJavaScript(`
    document.querySelectorAll(".toast-item").forEach(e => e.remove());
    window.__BRANESTI_QA__.smokeCigaretteTest();
  `);
  await flushFrames(win, 8);
  await snap(win, '43_cigarette_3d_hand_smoke.png');

  // 44. 3D Beer Bottle in hand + Drunk / Crossfaded double-vision & sway
  await win.webContents.executeJavaScript(`
    document.querySelectorAll(".toast-item").forEach(e => e.remove());
    window.__BRANESTI_QA__.drinkBeerTest();
  `);
  await flushFrames(win, 8);
  await snap(win, '44_beer_bottle_drunk_crossfaded.png');

  // 45. Rebuilt Magazin Mixt exterior (stocked windows, glass door, beer cooler, no blocking crate)
  await win.webContents.executeJavaScript(`
    document.querySelectorAll(".toast-item").forEach(e => e.remove());
    window.__BRANESTI_QA__.selectQuickSlot(0);
    window.__BRANESTI_QA__.setTime(1, 21.5);
    window.__BRANESTI_QA__.setWeather("senin");
    window.__BRANESTI_QA__.teleportToLandmark("magazin", 0, 12.5, true);
  `);
  await flushFrames(win, 8);
  await snap(win, '45_magazin_mixt_exterior.png');

  // 46. Expanded Magazin Mixt interior (3 aisles, twin coolers, checkout)
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.enterMagazinMixt()');
  await wait(350);
  await flushFrames(win, 8);
  await snap(win, '46_magazin_mixt_interior.png');
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.exitInterior()');
  await wait(300);

  // 47. Residential house exterior front door (verify single flush door, zero double slabs)
  await win.webContents.executeJavaScript(`
    window.__BRANESTI_QA__.teleportToHouseDoor(0);
  `);
  await flushFrames(win, 8);
  await snap(win, '47_house_door_clean.png');

  // 48. Safe House theme #6 (Cabana Vanatorului - verify zero floating loot box)
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.enterSafeHouseByIndex(6)');
  await wait(350);
  await flushFrames(win, 8);
  await snap(win, '48_cabana_vanatorului_fixed.png');
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.exitInterior()');
  await wait(300);

  // 49. Street Hobo Tent Camp (tents, outdoor mattresses, burn barrel) & upgraded NPC
  await win.webContents.executeJavaScript(`
    window.__BRANESTI_QA__.setTime(1, 21.8);
    window.__BRANESTI_QA__.setWeather("senin");
    window.__BRANESTI_QA__.teleportToHoboCamp(0);
  `);
  await flushFrames(win, 8);
  await snap(win, '49_hobo_camp_and_contrabandist.png');

  // 50. Black-market Contrabandist Shop UI
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.openShopTest("contraband", "Baroian Sergiu")');
  await flushFrames(win, 6);
  await snap(win, '50_contraband_shop_ui.png');
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.closeShopTest()');
  await flushFrames(win, 4);

  // 51. Upgraded 12G Shotgun + Blood Splatter FX burst
  await win.webContents.executeJavaScript(`
    window.__BRANESTI_QA__.giveWeaponsTest("pusca_pompa");
    window.__BRANESTI_QA__.triggerBloodBurstTest();
  `);
  await flushFrames(win, 6);
  await snap(win, '51_shotgun_blood_burst.png');

  // 52. Rotating Minimap heading-up check (Parcul Branesti rotated East)
  await win.webContents.executeJavaScript(`
    window.__BRANESTI_QA__.selectQuickSlot(0);
    window.__BRANESTI_QA__.teleportToLandmark("parc", 2.0, 14.0, false);
    window.__BRANESTI_QA__.teleport(-238, 38, -1.57, -0.02);
  `);
  await flushFrames(win, 8);
  await snap(win, '52_minimap_rotated_90deg.png');

  // Verify all 4 graphics presets & 4 lens profiles live
  const gfxReport = await win.webContents.executeJavaScript('window.__BRANESTI_QA__.testAllGraphicsPresets()');
  console.log('[QA] Graphics presets check:', JSON.stringify(gfxReport));

  // 33 & 34. FULL AUTOMATED PLAYTHROUGH STRESS TEST (all NPCs, Safes, Combat Kills, Upgrades, Vault, 112, Heist, Blackout, Save/Load)
  const stressReport = await win.webContents.executeJavaScript('window.__BRANESTI_QA__.runFullInteractionStressTest()');
  console.log('[QA] Full Playthrough Stress Test:', JSON.stringify(stressReport, null, 2));
  if (!stressReport.passed) {
    consoleErrors.push(`Stress test failed: ${stressReport.errors.join('; ')}`);
  }

  // 35-38. Visually verify 4 distinct uniquely-furnished Romanian house themes
  const themeShots = [
    { idx: 1, file: '35_house_theme_camera_obscura.png' },
    { idx: 2, file: '36_house_theme_musician.png' },
    { idx: 3, file: '37_house_theme_library.png' },
    { idx: 7, file: '38_house_theme_gamer.png' },
  ];
  for (const ts of themeShots) {
    const title = await win.webContents.executeJavaScript(`
      document.querySelectorAll(".toast-item").forEach(e => e.remove());
      window.__BRANESTI_QA__.enterSafeHouseByIndex(${ts.idx});
    `);
    await wait(350);
    await flushFrames(win, 8);
    console.log(`[QA] House Theme ${ts.idx}: ${title}`);
    await snap(win, ts.file);
    await win.webContents.executeJavaScript('window.__BRANESTI_QA__.exitInterior()');
    await wait(320);
  }

  // 39 & 40. Unlocked Achievements Showcase & Muscular 3D Character with Hunter Trenchcoat + Detective Hat + NVG Visor
  await win.webContents.executeJavaScript(`
    window.__BRANESTI_QA__.unlockAllAchievementsTest();
    window.__BRANESTI_QA__.openCharacterCreatorTab("achievements");
  `);
  await flushFrames(win, 8);
  await snap(win, '33_achievements_list.png');
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.openCharacterCreatorTab("customize")');
  await wait(450);
  await flushFrames(win, 10);
  await snap(win, '34_muscular_character_unlocked.png');
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.closeCharacterCreator()');
  await flushFrames(win, 4);

  // 3. station Branesti-Sat & CFR crossing
  await win.webContents.executeJavaScript(`
    window.__BRANESTI_QA__.setTime(1, 18.7);
    window.__BRANESTI_QA__.setWeather("senin");
    window.__BRANESTI_QA__.teleportToLandmark("halta", -20, 14, true);
  `);
  await snap(win, '03_halta_branesti_sat_crossing.png');

  // 4. Bridge Pustnicu & Lake Pustnicu (from dry eastern shore)
  await win.webContents.executeJavaScript(`
    window.__BRANESTI_QA__.setTime(1, 19.3);
    window.__BRANESTI_QA__.setWeather("senin");
    window.__BRANESTI_QA__.teleportToLandmark("pod", 36, -12, true);
  `);
  await flushFrames(win, 8);
  const metricsForest = await win.webContents.executeJavaScript('window.__BRANESTI_QA__.getMetrics()');
  await snap(win, '04_podul_pustnicu_lake.png');

  // 5. 3D handheld DSLR camera raised (B) in front of Primaria Branesti
  await win.webContents.executeJavaScript(`
    window.__BRANESTI_QA__.setTime(1, 19.35);
    window.__BRANESTI_QA__.setWeather("innorat");
    window.__BRANESTI_QA__.teleportToLandmark("primarie", 0, 22, true);
    window.__BRANESTI_QA__.setCameraView(true, false, false, 1.8);
  `);
  await wait(450);
  await snap(win, '05_dslr_3d_viewmodel_raised.png');

  // 6. Outlast viewfinder with Night Vision IR (N) aimed at Pandar (clean HUD-free viewfinder)
  await win.webContents.executeJavaScript(`
    window.__BRANESTI_QA__.setTime(1, 22.4);
    window.__BRANESTI_QA__.setWeather("ceata");
    window.__BRANESTI_QA__.teleportToLandmark("primarie", 0, 26, true);
    window.__BRANESTI_QA__.spawnPandarInFront(14);
    window.__BRANESTI_QA__.setCameraView(true, true, true, 1.5);
  `);
  await wait(350);
  await snap(win, '06_outlast_viewfinder_night_vision.png');

  // 7. Full-screen captured photo modal
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.captureTestPhoto()');
  await wait(450);
  await snap(win, '07_fullscreen_photo_modal.png');

  await win.webContents.executeJavaScript(`
    window.__BRANESTI_QA__.closePhotoModal();
    window.__BRANESTI_QA__.setCameraView(false, false, false, 1.0);
  `);
  await flushFrames(win, 4);

  // 8. Video / DSLR Settings menu
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.openSettings("video")');
  await snap(win, '08_video_dslr_settings.png');
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.closeSettings()');
  await flushFrames(win, 4);

  // 10. Smartphone Live OSM GPS Map (all 7 clues, 28 manholes, 9 interactive NPCs, police posts & Special Event)
  await win.webContents.executeJavaScript(`
    window.__BRANESTI_QA__.giveAllClues();
    window.__BRANESTI_QA__.spawnSpecialEvent("anca_balloons");
    window.__BRANESTI_QA__.teleportToLandmark("parc", 4, 10, false);
  `);
  await wait(2700);
  await win.webContents.executeJavaScript(`
    document.querySelectorAll(".toast-item").forEach(e => e.remove());
    window.__BRANESTI_QA__.openPhone("map");
  `);
  await snap(win, '10_smartphone_gps_osm.png');
  await win.webContents.executeJavaScript('window.__BRANESTI_QA__.closePhone()');
  await flushFrames(win, 4);

  // 9. Shattering Day 8 Ruptura sequence - capture both cracked crimson Day 8 AND exploding 42+ shards
  await win.webContents.executeJavaScript(`
    window.__BRANESTI_QA__.setTime(8, 0.05);
    window.__BRANESTI_QA__.teleportToLandmark("primarie", 0, 26, true);
    window.__BRANESTI_QA__.triggerRuptura("police");
  `);
  await wait(1150);
  await snap(win, '09_ruptura_ziua8_shatter.png');
  await wait(850);
  await snap(win, '09b_ruptura_ziua8_shards.png');

  const finalMetrics = await win.webContents.executeJavaScript('window.__BRANESTI_QA__.getMetrics()');
  const summary = {
    desktopBridgeOk,
    consoleErrorCount: consoleErrors.length,
    consoleErrors,
    stressPassed: stressReport.passed,
    stressChecksCount: stressReport.checks.length,
    stressErrors: stressReport.errors,
    metricsParc,
    metricsInterior,
    metricsEvent,
    metricsForest,
    finalMetrics,
  };
  fs.writeFileSync(path.join(process.cwd(), 'qa', 'qa_results.json'), JSON.stringify(summary, null, 2), 'utf8');
  console.log('[QA] Summary:', JSON.stringify(summary, null, 2));

  win.destroy();
  app.exit(consoleErrors.length > 0 ? 1 : 0);
});
