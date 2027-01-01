(function(){try{var t=localStorage.getItem("atlas-theme");if(t==="day"||t==="night"){document.documentElement.setAttribute("data-theme",t);}}catch(e){}})();
/* the route is painted by app.js, which releases the blocks base.css holds
   back for that first frame; if the script never runs, release them anyway */
setTimeout(function(){ document.documentElement.setAttribute('data-routed',''); }, 1600);
