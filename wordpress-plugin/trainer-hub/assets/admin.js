(function () {
  // Workout builder: add/remove exercise rows.
  var rows = document.getElementById('th-builder-rows');
  var add = document.getElementById('th-add-row');
  if (rows && add) {
    add.addEventListener('click', function () {
      var i = Date.now();
      var opts = document.getElementById('th-ex-options').innerHTML;
      var tr = document.createElement('tr');
      tr.innerHTML =
        '<td><select name="th_items[' + i + '][exercise_id]">' + opts + '</select></td>' +
        '<td><input type="number" min="1" max="20" name="th_items[' + i + '][sets]" value="3" class="small-text"></td>' +
        '<td><input type="text" name="th_items[' + i + '][reps]" value="10" class="small-text"></td>' +
        '<td><input type="number" step="0.5" min="0" name="th_items[' + i + '][weight_kg]" class="small-text"></td>' +
        '<td><input type="number" min="0" name="th_items[' + i + '][rest_sec]" value="90" class="small-text"></td>' +
        '<td><input type="text" name="th_items[' + i + '][superset]" class="small-text" placeholder="A"></td>' +
        '<td><input type="text" name="th_items[' + i + '][notes]"></td>' +
        '<td><button type="button" class="button-link th-remove-row" aria-label="Remove">✕</button></td>';
      rows.appendChild(tr);
    });
    rows.addEventListener('click', function (e) {
      if (e.target.classList.contains('th-remove-row') && rows.children.length > 1) {
        e.target.closest('tr').remove();
      }
    });
  }

  // Modules: grey out modules whose parents are off; warn before switching off a parent.
  var form = document.getElementById('th-modules-form');
  if (!form) return;
  var cards = {};
  form.querySelectorAll('.th-module').forEach(function (el) { cards[el.dataset.key] = el; });
  function on(key) {
    var el = cards[key];
    if (!el) return false;
    if (!el.querySelector('input').checked) return false;
    var needs = el.dataset.needs ? el.dataset.needs.split(',') : [];
    if (!needs.length) return true;
    var ok = needs.map(on);
    return el.dataset.any === '1' ? ok.indexOf(true) > -1 : ok.indexOf(false) === -1;
  }
  function refresh() {
    Object.keys(cards).forEach(function (k) {
      var el = cards[k];
      var needs = el.dataset.needs ? el.dataset.needs.split(',') : [];
      var parentsOk = !needs.length || (el.dataset.any === '1' ? needs.some(on) : needs.every(on));
      el.classList.toggle('is-blocked', !parentsOk);
      el.classList.toggle('is-on', on(k));
    });
  }
  form.addEventListener('change', function (e) {
    var el = e.target.closest('.th-module');
    if (el && !e.target.checked) {
      var key = el.dataset.key;
      var kids = Object.keys(cards).filter(function (k) {
        return (cards[k].dataset.needs || '').split(',').indexOf(key) > -1 && on(k) !== false && cards[k].querySelector('input').checked;
      });
      if (kids.length) {
        var names = kids.map(function (k) { return cards[k].querySelector('strong').textContent; });
        if (!window.confirm('Switching this off also switches off: ' + names.join(', ') + '. Continue?')) {
          e.target.checked = true;
        }
      }
    }
    refresh();
  });
  refresh();
})();
