define('custom:controllers/duplicates', ['controller'], function (Dep) {
    return Dep.extend({
        actionIndex: function () {
            this.main('custom:views/duplicates/report');
        },
        actionList: function () {
            this.actionIndex();
        }
    });
});
