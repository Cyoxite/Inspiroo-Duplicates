define('custom:views/duplicates/report', ['view', 'lib!handlebars'], function (Dep, Handlebars) {
    return Dep.extend({
        templateContent: [
            '<div class="page-header">',
            '    <h3>{{title}}</h3>',
            '    <div class="header-buttons pull-right">',
            '        <button class="btn btn-default" data-action="refresh">{{refreshLabel}}</button>',
            '    </div>',
            '</div>',
            '<div class="panel panel-default">',
            '    <div class="panel-body">',
            '        {{#if generatedAt}}<div class="text-muted small">{{generatedAtLabel}}: {{generatedAt}}</div>{{/if}}',
            '    </div>',
            '</div>',
            '{{#if warnings.length}}',
            '<div class="panel panel-warning">',
            '  <div class="panel-heading"><strong>{{errorsLabel}}</strong></div>',
            '  <div class="panel-body"><ul>{{#each warnings}}<li>{{this}}</li>{{/each}}</ul></div>',
            '</div>',
            '{{/if}}',
            '{{#if notes.length}}',
            '<div class="panel panel-default">',
            '  <div class="panel-heading"><strong>{{notesLabel}}</strong></div>',
            '  <div class="panel-body"><ul>{{#each notes}}<li>{{this}}</li>{{/each}}</ul></div>',
            '</div>',
            '{{/if}}',
            '{{#each summaryCards}}',
            '<div class="panel panel-default">',
            '    <div class="panel-heading"><strong>{{entityType}}</strong> · {{metricLabel}}</div>',
            '    <div class="panel-body row">',
            '        <div class="col-sm-4"><strong>{{duplicateGroupsLabel}}:</strong> {{duplicateGroups}}</div>',
            '        <div class="col-sm-4"><strong>{{duplicateRecordsLabel}}:</strong> {{duplicateRecords}}</div>',
            '        <div class="col-sm-4"><strong>{{maxClusterLabel}}:</strong> {{maxCluster}}</div>',
            '    </div>',
            '</div>',
            '{{/each}}',
            '{{#each sections}}',
            '<div class="panel panel-default">',
            '    <div class="panel-heading"><strong>{{sectionTitle}}</strong></div>',
            '    <div class="panel-body">',
            '        {{#if groups.length}}',
            '            {{#each groups}}',
            '            <div class="well well-sm">',
            '                <div><strong>{{displayValue}}</strong> <span class="text-muted">({{count}})</span></div>',
            '                <ul style="margin-top: 8px;">',
            '                    {{#each items}}',
            '                        <li><a href="{{url}}">{{entityType}}: {{name}}</a></li>',
            '                    {{/each}}',
            '                </ul>',
            '            </div>',
            '            {{/each}}',
            '        {{else}}',
            '            <div class="text-muted">{{../noneLabel}}</div>',
            '        {{/if}}',
            '    </div>',
            '</div>',
            '{{/each}}'
        ].join(''),

        events: {
            'click [data-action="refresh"]': function () {
                this.loadReport();
            }
        },

        setup: function () {
            this.template = Handlebars.compile(this.templateContent);
            this.titleText = this.getLanguage().translate('title', 'labels', 'Duplicates');
            this.generatedAtLabel = this.getLanguage().translate('generatedAt', 'labels', 'Duplicates');
            this.refreshLabel = this.getLanguage().translate('refresh', 'labels', 'Duplicates');
            this.noneLabel = this.getLanguage().translate('none', 'labels', 'Duplicates');
            this.notesLabel = this.getLanguage().translate('notes', 'labels', 'Duplicates');
            this.errorsLabel = this.getLanguage().translate('errors', 'labels', 'Duplicates');
            this.reportData = {summaryCards: [], sections: [], notes: [], warnings: []};
            this.wait(true);
            this.loadReport();
        },

        data: function () {
            return {
                title: this.titleText,
                generatedAtLabel: this.generatedAtLabel,
                refreshLabel: this.refreshLabel,
                noneLabel: this.noneLabel,
                notesLabel: this.notesLabel,
                errorsLabel: this.errorsLabel,
                generatedAt: this.reportData.generatedAt || '',
                summaryCards: this.reportData.summaryCards || [],
                sections: this.reportData.sections || [],
                notes: this.reportData.notes || [],
                warnings: this.reportData.warnings || []
            };
        },

        loadReport: function () {
            var self = this;
            self.wait(true);

            return Espo.Ajax.getRequest('DuplicatesReport')
                .then(function (response) {
                    var t = function (key) {
                        return self.getLanguage().translate(key, 'labels', 'Duplicates');
                    };
                    var summaryCards = [];

                    ['Lead', 'Account'].forEach(function (entityType) {
                        ['email', 'website', 'address'].forEach(function (metric) {
                            var item = (((response || {}).summary || {})[entityType] || {})[metric] || {};
                            summaryCards.push({
                                entityType: t(entityType),
                                metricLabel: t(metric),
                                duplicateGroupsLabel: t('duplicateGroups'),
                                duplicateRecordsLabel: t('duplicateRecords'),
                                maxClusterLabel: t('maxCluster'),
                                duplicateGroups: item.duplicateGroups || 0,
                                duplicateRecords: item.duplicateRecords || 0,
                                maxCluster: item.maxCluster || 0
                            });
                        });
                    });

                    var sections = [];
                    ['email', 'website', 'address'].forEach(function (metric) {
                        ['Lead', 'Account'].forEach(function (entityType) {
                            sections.push({
                                sectionTitle: t(entityType) + ' · ' + t(metric),
                                groups: ((((response || {}).sections || {})[metric] || {})[entityType]) || []
                            });
                        });
                    });

                    self.reportData = {
                        generatedAt: response.generatedAt || '',
                        summaryCards: summaryCards,
                        sections: sections,
                        notes: (((response || {}).meta || {}).notes) || [],
                        warnings: (((response || {}).meta || {}).warnings) || []
                    };

                    self.wait(false);
                    self.reRender();
                })
                .catch(function (xhr) {
                    self.wait(false);
                    self.reportData = {
                        generatedAt: '',
                        summaryCards: [],
                        sections: [],
                        notes: [],
                        warnings: ['Request failed. HTTP ' + (xhr && xhr.status ? xhr.status : 'unknown')]
                    };
                    self.reRender();
                    self.notify('Error loading duplicates report', 'error');
                    if (typeof console !== 'undefined' && console.error) {
                        console.error(xhr);
                    }
                });
        }
    });
});
