$(function() {
    console.log("Welcome to ZAFA!");
    var base_url = "API";
    var loads = ["banner", "about", "quote", "admission", "contact"];
    loads.forEach(function(load) {
        $("#" + load).load(base_url + "/partials/" + load + ".html");
        console.log("[System] Section <" + load + "> Loaded.")
    });
    $("#accordion").load(base_url + "/partials/news.html", function() {
        $("#accordion").accordion({ collapsible: true, active: false, heightStyle: "content" });
        console.log("[System] News Loaded.")
    });
    $.get(base_url + "/links.json", function(data) {
        for (i = 0; i < data.length - 1; i++) { $("#friendlinks").append('<li class="px-2 py-3 border-b border-gray-200"><a href="' + data[i].href + '">' + data[i].title + "</a></li>") }
        $("#friendlinks").append('<li class="px-2 py-3"><a href="' + data[i].href + '">' + data[data.length - 1].title + "</a></li>");
        console.log("[System] Quick Links Loaded.");
        setTimeout(function() { $("#loading").fadeOut(50) }, 400)
    })
});

function togglenav() { $("#mobi-nav").fadeToggle() };