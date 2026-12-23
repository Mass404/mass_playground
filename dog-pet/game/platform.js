// Thin wrappers over the container JS API (window.xhs.miniTool).
// Every call checks client version + method presence and never falls back to browser storage.
(function () {
  "use strict";

  function miniTool() {
    return (window.xhs && window.xhs.miniTool) || null;
  }

  function readBuildVersion(launchOptions) {
    var env = launchOptions && launchOptions.miniToolEnv;
    return Number(env && env.buildVersion) || 0;
  }

  var versionPromise = null;
  function clientVersion() {
    if (!versionPromise) {
      versionPromise = (async function () {
        var sync = readBuildVersion(window.xhs && window.xhs.launchOptions);
        if (sync) return Math.floor(sync / 1000);
        var mt = miniTool();
        if (!mt || typeof mt.getLaunchOptions !== "function") return 0;
        try {
          return Math.floor(readBuildVersion(await mt.getLaunchOptions()) / 1000);
        } catch (e) {
          return 0;
        }
      })();
    }
    return versionPromise;
  }

  async function api(minVersion, name) {
    var mt = miniTool();
    if (!mt || typeof mt[name] !== "function") return null;
    var v = await clientVersion();
    if (v < minVersion) return null;
    return mt;
  }

  var Platform = {
    available: function () {
      return !!miniTool();
    },

    getStore: async function (key) {
      var mt = await api(9460, "getStorage");
      if (!mt) return null;
      try {
        var res = await mt.getStorage({ key: key });
        return res && typeof res.data === "string" ? JSON.parse(res.data) : null;
      } catch (e) {
        return null;
      }
    },

    setStore: async function (key, value) {
      var mt = await api(9460, "setStorage");
      if (!mt) return false;
      try {
        var res = await mt.setStorage({ key: key, data: JSON.stringify(value) });
        return !!res && res.errMsg === "setStorage:ok";
      } catch (e) {
        return false;
      }
    },

    vibrate: function (type) {
      api(9500, "vibrateShort").then(function (mt) {
        if (mt) mt.vibrateShort({ type: type }).catch(function () {});
      });
    },

    keepScreenOn: function (on) {
      api(9550, "setKeepScreenOn").then(function (mt) {
        if (mt) mt.setKeepScreenOn({ keepScreenOn: !!on }).catch(function () {});
      });
    },

    canShare: async function () {
      return !!(await api(9530, "share"));
    },

    shareCard: async function () {
      var mt = await api(9530, "share");
      if (!mt) return false;
      try {
        await mt.share({ type: "card" });
        return true;
      } catch (e) {
        return false;
      }
    },

    windowInfo: async function () {
      var mt = await api(9490, "getWindowInfo");
      if (!mt) return null;
      try {
        return await mt.getWindowInfo();
      } catch (e) {
        return null;
      }
    },

    hasGyro: async function () {
      var mt = miniTool();
      if (!mt) return false;
      var names = ["startGyroscope", "stopGyroscope", "onGyroscopeChange", "offGyroscopeChange"];
      for (var i = 0; i < names.length; i++) {
        if (typeof mt[names[i]] !== "function") return false;
      }
      return (await clientVersion()) >= 9500;
    },

    startGyro: async function (callback) {
      if (!(await Platform.hasGyro())) return false;
      var mt = miniTool();
      try {
        mt.onGyroscopeChange(callback);
        await mt.startGyroscope({ interval: "ui" });
        return true;
      } catch (e) {
        mt.offGyroscopeChange(callback);
        return false;
      }
    },

    stopGyro: async function (callback) {
      var mt = miniTool();
      if (!mt || typeof mt.stopGyroscope !== "function") return;
      try {
        await mt.stopGyroscope();
      } catch (e) {
        // ignore
      } finally {
        mt.offGyroscopeChange(callback);
      }
    },
  };

  window.Dog = window.Dog || {};
  window.Dog.Platform = Platform;
})();
