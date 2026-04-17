define('custom:views/duplicates/report', ['view', 'lib!handlebars'], function (Dep, Handlebars) {
    return Dep.extend({
        templateContent: [
            '<style>',
            '    .duplicates-item-row { display: flex; align-items: baseline; gap: 6px; margin: 2px 0 6px 0; flex-wrap: wrap; }',
            '    .duplicates-item-row .duplicate-record-link { flex: 1 1 auto; min-width: 0; word-break: break-word; }',
            '    .duplicates-item-row .btn-duplicate-delete { flex: 0 0 auto; padding: 1px 6px; line-height: 1.2; border: 1px solid transparent; border-radius: 3px; background: transparent; color: #c55; opacity: 0.65; }',
            '    .duplicates-item-row:hover .btn-duplicate-delete { opacity: 1; background-color: rgba(200, 80, 80, 0.08); border-color: rgba(200, 80, 80, 0.25); }',
            '    .duplicates-item-row .btn-duplicate-delete:focus { outline: thin dotted; outline-offset: 1px; }',
            '    .duplicates-item-row .btn-duplicate-delete:disabled { opacity: 0.35; cursor: not-allowed; }',
            '    .duplicates-item-row .btn-duplicate-delete .delete-icon { font-size: 12px; vertical-align: middle; }',
            '</style>',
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
            '                    <li>',
            '                        <div class="duplicates-item-row">',
            '                            <a class="duplicate-record-link" href="{{url}}">{{entityType}}: {{name}}</a>',
            '                            <button type="button" class="btn-duplicate-delete" data-action="deleteDuplicateRecord" data-entity-type="{{entityType}}" data-id="{{id}}" title="{{@root.deleteRecordTitle}}">',
            '                                <span class="delete-icon fas fa-trash-alt" aria-hidden="true"></span>',
            '                            </button>',
            '                        </div>',
            '                    </li>',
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
            },
            'click [data-action="deleteDuplicateRecord"]': function (e) {
                e.preventDefault();
                e.stopPropagation();
                this.deleteDuplicateRecord(e.currentTarget);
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
            this.deleteRecordTitle = this.getLanguage().translate('deleteRecordTitle', 'labels', 'Duplicates');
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
                deleteRecordTitle: this.deleteRecordTitle,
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
        },

        deleteDuplicateRecord: function (buttonEl) {
            var self = this;
            var entityType = buttonEl.getAttribute('data-entity-type');
            var id = buttonEl.getAttribute('data-id');

            if (!entityType || !id) {
                return;
            }

            var lang = this.getLanguage();
            var message = lang.translate('deleteRecordConfirm', 'messages', 'Duplicates');
            var confirmText = lang.translate('confirmDelete', 'labels', 'Duplicates');

            var runDelete = function () {
                buttonEl.disabled = true;

                Espo.Ajax.deleteRequest(entityType + '/' + id)
                    .then(function () {
                        self.notify(lang.translate('deleteRecordSuccess', 'messages', 'Duplicates'), 'success');
                        self.loadReport();
                    })
                    .catch(function (xhr) {
                        buttonEl.disabled = false;

                        if (xhr && xhr.status === 403) {
                            xhr.errorIsHandled = true;
                            self.notify(lang.translate('deleteRecordForbidden', 'messages', 'Duplicates'), 'error');
                            return;
                        }

                        self.notify(lang.translate('deleteRecordFailed', 'messages', 'Duplicates'), 'error');
                    });
            };

            if (typeof self.confirm === 'function') {
                self.confirm({
                    message: message,
                    confirmText: confirmText
                }).then(runDelete);
            } else if (window.confirm(message)) {
                runDelete();
            }
        }
    });
});
