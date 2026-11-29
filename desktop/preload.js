'use strict';
/* Ponte mínima entre a janela e o app: só avisa "estou no Windows". Nenhum acesso a arquivos ou ao sistema. */
const { contextBridge } = require('electron');
contextBridge.exposeInMainWorld('SPOTTER_DESKTOP', Object.freeze({ platform: process.platform }));
