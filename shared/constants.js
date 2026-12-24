export const GAME_NAME = 'CROSSLINE';

export const PLAYER = {
  RADIUS: 0.42,
  STAND_HEIGHT: 1.8,
  CROUCH_HEIGHT: 1.15,
  STAND_EYE: 1.62,
  CROUCH_EYE: 1.02,
  HEAD_RADIUS: 0.25,
  HEAD_OFFSET_STAND: 1.56,
  HEAD_OFFSET_CROUCH: 0.98,
  MAX_HP: 150,
  REGEN_DELAY: 3.5,   // Seconds without taking damage before health regenerates
  REGEN_RATE: 32,     // HP restored per second during regeneration
  RESPAWN_TIME: 3.0,
  STEP_HEIGHT: 0.45,
};

export const MOVE = {
  WALK_SPEED: 7.4,
  SPRINT_SPEED: 10.6,
  BOOST_SPEED: 17.5,
  BOOST_DURATION: 2.0,
  BOOST_COOLDOWN: 5.0,
  CROUCH_SPEED: 4.1,
  ADS_SPEED_MULT: 0.62,
  GROUND_ACCEL: 56.0,
  GROUND_FRICTION: 12.5,
  AIR_ACCEL: 16.0,
  AIR_DRAG: 0.8,
  JUMP_SPEED: 8.6,
  GRAVITY: 23.0,
  MAX_DT: 0.05,
};

export const MATCH = {
  TICK_RATE: 20, // Server snapshot broadcast rate (Hz)
  SIM_RATE: 60,  // Server simulation step rate (Hz)
  SCORE_LIMIT: 25,
  MATCH_DURATION: 240, // 4:00 Team Deathmatch timer (seconds)
  MAX_PLAYERS_PER_ROOM: 12,
  DEFAULT_BOT_COUNT: 5,
  SPAWN_PROTECTION: 2.5,
  ROOM_CODE_LEN: 6,
};

export const MSG = {
  JOIN: 'join',
  WELCOME: 'welcome',
  INPUT: 'input',
  SHOOT: 'shoot',
  RELOAD: 'reload',
  SWITCH_WEAPON: 'switch_weapon',
  UPDATE_SETTINGS: 'update_settings',
  CHANGE_MAP: 'change_map',
  SET_BOT_COUNT: 'set_bot_count',
  RESPAWN_REQUEST: 'respawn_request',
  PING: 'ping',
  PONG: 'pong',
  SNAPSHOT: 'snapshot',
  HIT_CONFIRM: 'hit_confirm',
  SHOT_FX: 'shot_fx',
  KILL_EVENT: 'kill_event',
  ROOM_INFO: 'room_info',
  ERROR: 'error',
  RESTART_MATCH: 'restart_match',
};
