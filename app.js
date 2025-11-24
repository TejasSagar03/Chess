(function(){
  'use strict';
  angular.module('chessApp',[])
    .controller('MainController',['$scope',function($scope){
      var vm = this;
      vm.theme = 'dark';
      vm.soundOn = true;
      vm.currentTurn = 'w';
      vm.mode = 'pva';       // 'pva' or 'pvp'
      vm.humanColor = 'w';   // 'w' or 'b'

      vm.toggleTheme = function(){
        vm.theme = vm.theme === 'dark' ? 'light' : 'dark';
      };
      vm.toggleSound = function(){
        vm.soundOn = !vm.soundOn;
        if(window.__chessSetSoundOn){
          window.__chessSetSoundOn(vm.soundOn);
        }
      };
      vm.setMode = function(mode){
        vm.mode = mode;
        if(window.chessSetMode){
          window.chessSetMode(mode);
        }
        if(window.chessNewGame){
          window.chessNewGame();
        }
      };
      vm.setHumanColor = function(color){
        vm.humanColor = color;
        if(window.chessSetHumanColor){
          window.chessSetHumanColor(color);
        }
        if(window.chessNewGame){
          window.chessNewGame();
        }
      };

      window.__chessUpdateTurn = function(t){
        $scope.$applyAsync(function(){
          vm.currentTurn = t;
        });
      };

      // initial sync
      if(window.chessSetMode) window.chessSetMode(vm.mode);
      if(window.chessSetHumanColor) window.chessSetHumanColor(vm.humanColor);
    }]);
})();