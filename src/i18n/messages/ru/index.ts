import academy from './academy.json';
import arena from './arena.json';
import auth from './auth.json';
import brain from './brain.json';
import common from './common.json';
import garage from './garage.json';

const messages = { ...common, garage, brain, arena, academy, auth };
export default messages;
