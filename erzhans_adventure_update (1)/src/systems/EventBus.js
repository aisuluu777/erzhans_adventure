import Phaser from 'phaser';

// Общая шина событий игры:
//   quest:started / quest:ready / quest:completed (id)
//   item:picked / item:removed (id)
//   location:entered (id)
//   dialogue:started / dialogue:ended (scriptId)
//   state:changed
const bus = new Phaser.Events.EventEmitter();
export default bus;
