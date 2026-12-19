# Seeds the review demo server. Run with `rails runner` inside the Redmine
# container (install.sh does this). Idempotent: data is created only once,
# settings and passwords are re-applied on every run.

ActionMailer::Base.perform_deliveries = false

Redmine::DefaultData::Loader.load('en') if Redmine::DefaultData::Loader.no_data?

Setting.rest_api_enabled = '1'
Setting.login_required = '1'
Setting.self_registration = '0'
Setting.host_name = ENV.fetch('DOMAIN')
Setting.protocol = 'https'
Setting.default_language = 'en'
Setting.notified_events = []
Setting.attachment_max_size = 20_480 # KB

def ensure_user(login, firstname, lastname, password)
  user = User.find_by(login: login) || User.new(firstname: firstname, lastname: lastname,
                                                mail: "#{login}@example.com")
  user.login = login
  user.password = user.password_confirmation = password
  user.must_change_passwd = false
  user.status = User::STATUS_ACTIVE
  user.save!
  user
end

admin = User.find_by!(login: 'admin')
admin.password = admin.password_confirmation = ENV.fetch('ADMIN_PASSWORD')
admin.must_change_passwd = false
admin.save!

reviewer = ensure_user('appreview', 'App', 'Reviewer', ENV.fetch('REVIEW_PASSWORD'))
colleague = ensure_user('ana.novak', 'Ana', 'Novak', SecureRandom.hex(16))
lead = ensure_user('mark.smith', 'Mark', 'Smith', SecureRandom.hex(16))

unless Project.exists?(identifier: 'mobile-app')
  manager = Role.find_by!(name: 'Manager')
  developer = Role.find_by!(name: 'Developer')
  status = IssueStatus.all.index_by(&:name)
  priority = IssuePriority.all.index_by(&:name)
  tracker = Tracker.all.index_by(&:name)
  activities = TimeEntryActivity.all.to_a
  today = Date.today

  projects = [
    ['Mobile App', 'mobile-app', 'iOS and Android apps for our customers.'],
    ['Website Redesign', 'website-redesign', 'New marketing website and blog.'],
    ['Internal Tools', 'internal-tools', 'Dashboards and automation for the team.'],
  ].map do |name, identifier, description|
    project = Project.new(name: name, identifier: identifier, description: description, is_public: false)
    project.enabled_module_names = %w[issue_tracking time_tracking wiki files news]
    project.trackers = Tracker.all
    project.save!
    Member.create!(project: project, principal: reviewer, role_ids: [manager.id])
    Member.create!(project: project, principal: colleague, role_ids: [developer.id])
    Member.create!(project: project, principal: lead, role_ids: [manager.id])
    project
  end
  mobile, web, tools = projects

  # [project, tracker, subject, status, priority, author, assignee, days ago created, due in days]
  rows = [
    [mobile, 'Bug', 'Crash when opening an issue with a very long description', 'In Progress', 'Urgent', colleague, reviewer, 6, 2],
    [mobile, 'Feature', 'Add dark mode support to the settings screen', 'New', 'Normal', lead, reviewer, 10, 14],
    [mobile, 'Feature', 'Offline mode for viewing recent issues', 'Feedback', 'High', reviewer, lead, 21, 30],
    [mobile, 'Bug', 'Push notification badge does not reset', 'Resolved', 'Normal', colleague, colleague, 15, nil],
    [mobile, 'Support', 'Customer cannot sign in after password reset', 'New', 'High', lead, reviewer, 2, 1],
    [mobile, 'Feature', 'Home Screen widget for running timer', 'Closed', 'Normal', reviewer, reviewer, 30, nil],
    [mobile, 'Bug', 'Attachments larger than 10 MB fail to upload', 'In Progress', 'High', reviewer, colleague, 4, 5],
    [web, 'Feature', 'New pricing page layout', 'In Progress', 'High', lead, reviewer, 8, 7],
    [web, 'Bug', 'Contact form sends duplicate emails', 'New', 'Urgent', colleague, reviewer, 1, 2],
    [web, 'Feature', 'Blog: add RSS feed', 'New', 'Low', reviewer, colleague, 12, 21],
    [web, 'Support', 'Update privacy policy page', 'Resolved', 'Normal', lead, reviewer, 9, nil],
    [web, 'Feature', 'Optimise hero images for mobile', 'Feedback', 'Normal', reviewer, lead, 5, 10],
    [tools, 'Feature', 'Weekly time report export to CSV', 'New', 'Normal', lead, reviewer, 3, 12],
    [tools, 'Bug', 'Dashboard shows wrong totals for last month', 'In Progress', 'High', colleague, reviewer, 7, 3],
    [tools, 'Feature', 'Slack notifications for deployments', 'Closed', 'Low', reviewer, colleague, 25, nil],
    [tools, 'Support', 'Grant Ana access to the staging server', 'New', 'Normal', colleague, lead, 1, nil],
  ]

  issues = rows.map do |project, tracker_name, subject, status_name, priority_name, author, assignee, ago, due|
    issue = Issue.new(project: project, tracker: tracker[tracker_name], subject: subject,
                      author: author, assigned_to: assignee,
                      priority: priority[priority_name], status: status[status_name],
                      start_date: today - ago, due_date: due && today + due,
                      done_ratio: { 'In Progress' => 40, 'Feedback' => 70, 'Resolved' => 100, 'Closed' => 100 }.fetch(status_name, 0),
                      estimated_hours: [2, 4, 6, 8, 12].sample,
                      description: "#{subject}.\n\nSteps and context are described in the comments below.")
    issue.save!
    issue
  end

  comments = [
    [colleague, 'I can reproduce this on iOS 26 with the latest build.'],
    [reviewer, 'Looking into it now, will update by the end of the day.'],
    [lead, 'Thanks! Please add a screenshot if you have one.'],
  ]
  issues.each_with_index do |issue, i|
    comments.first((i % 3) + 1).each do |user, note|
      issue.reload
      issue.init_journal(user, note)
      issue.save!
    end
    [reviewer, colleague, lead].reject { |u| u == issue.author }.first(2).each { |u| issue.add_watcher(u) }
  end

  IssueRelation.create!(issue_from: issues[0], issue_to: issues[6], relation_type: 'relates')
  IssueRelation.create!(issue_from: issues[7], issue_to: issues[11], relation_type: 'relates')
  IssueRelation.create!(issue_from: issues[13], issue_to: issues[12], relation_type: 'blocks')

  # Time entries for the reviewer over the last three weeks (weekdays only).
  (0..20).map { |d| today - d }.reject { |d| d.saturday? || d.sunday? }.each_with_index do |day, i|
    issues.select { |iss| iss.assigned_to == reviewer && !iss.closed? }.rotate(i).first(2).each_with_index do |issue, j|
      TimeEntry.create!(project: issue.project, issue: issue, user: reviewer, author: reviewer,
                        spent_on: day, hours: [1.5, 2, 3, 0.5, 4][(i + j) % 5],
                        activity: activities[(i + j) % activities.size],
                        comments: ['Implementation', 'Code review', 'Testing', 'Meeting with team'][(i + j) % 4])
    end
  end

  query = IssueQuery.new(name: 'Urgent & high priority', user: reviewer, visibility: Query::VISIBILITY_PRIVATE)
  query.add_filter('status_id', 'o', [''])
  query.add_filter('priority_id', '=', [priority['High'].id.to_s, priority['Urgent'].id.to_s])
  query.save!
end

puts
puts '=' * 60
puts "Server:            https://#{ENV.fetch('DOMAIN')}"
puts "Review login:      appreview / #{ENV.fetch('REVIEW_PASSWORD')}"
puts "Review API key:    #{reviewer.reload.api_key}"
puts "Admin login:       admin / #{ENV.fetch('ADMIN_PASSWORD')}"
puts '=' * 60
