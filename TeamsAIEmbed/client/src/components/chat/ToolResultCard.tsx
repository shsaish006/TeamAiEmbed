import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface ToolResultCardProps {
  toolName: string;
  result: any;
}

export function ToolResultCard({ toolName, result }: ToolResultCardProps) {
  const getToolIcon = (toolName: string) => {
    switch (toolName) {
      case 'project_status':
        return 'fas fa-project-diagram';
      case 'user_management':
        return 'fas fa-users';
      case 'data_analysis':
        return 'fas fa-chart-bar';
      default:
        return 'fas fa-tools';
    }
  };

  const getToolColor = (toolName: string) => {
    switch (toolName) {
      case 'project_status':
        return 'text-chart-1';
      case 'user_management':
        return 'text-chart-2';
      case 'data_analysis':
        return 'text-chart-3';
      default:
        return 'text-primary';
    }
  };

  const renderProjectStatus = (data: any) => (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="text-center p-3 bg-muted/30 rounded-lg">
          <div className="text-2xl font-bold text-chart-1" data-testid="tasks-completed">
            {data.tasksCompleted}/{data.tasksTotal}
          </div>
          <div className="text-sm text-muted-foreground">Tasks Completed</div>
        </div>
        <div className="text-center p-3 bg-muted/30 rounded-lg">
          <div className="text-2xl font-bold text-chart-2" data-testid="tasks-progress">
            {data.tasksInProgress}
          </div>
          <div className="text-sm text-muted-foreground">In Progress</div>
        </div>
        <div className="text-center p-3 bg-muted/30 rounded-lg">
          <div className="text-2xl font-bold text-chart-4" data-testid="overall-progress">
            {data.progress}%
          </div>
          <div className="text-sm text-muted-foreground">Overall Progress</div>
        </div>
      </div>
      
      <div className="space-y-3">
        {data.tasks?.map((task: any, index: number) => (
          <div key={task.id} className="flex items-center justify-between p-3 bg-muted/30 rounded" data-testid={`task-${index}`}>
            <div>
              <div className="font-medium">{task.name}</div>
              <div className="text-sm text-muted-foreground">Due: {new Date(task.dueDate).toLocaleDateString()}</div>
            </div>
            <Badge variant={task.status === 'Completed' ? 'default' : task.status === 'In Progress' ? 'secondary' : 'outline'}>
              {task.status}
            </Badge>
          </div>
        ))}
      </div>
    </div>
  );

  const renderUserManagement = (data: any) => (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="text-center p-3 bg-muted/30 rounded-lg">
          <div className="text-2xl font-bold text-chart-2" data-testid="total-users">
            {data.totalUsers}
          </div>
          <div className="text-sm text-muted-foreground">Total Users</div>
        </div>
        <div className="text-center p-3 bg-muted/30 rounded-lg">
          <div className="text-2xl font-bold text-green-600" data-testid="active-users">
            {data.activeUsers}
          </div>
          <div className="text-sm text-muted-foreground">Active Users</div>
        </div>
        <div className="text-center p-3 bg-muted/30 rounded-lg">
          <div className="text-2xl font-bold text-blue-600" data-testid="admin-users">
            {data.adminUsers}
          </div>
          <div className="text-sm text-muted-foreground">Admin Users</div>
        </div>
      </div>
      
      <div className="space-y-3">
        {data.users?.slice(0, 5).map((user: any, index: number) => (
          <div key={user.id} className="flex items-center justify-between p-3 bg-muted/30 rounded" data-testid={`user-${index}`}>
            <div>
              <div className="font-medium">{user.name}</div>
              <div className="text-sm text-muted-foreground">{user.email} • {user.department}</div>
            </div>
            <div className="flex items-center space-x-2">
              <Badge variant={user.role === 'Admin' ? 'default' : 'secondary'}>
                {user.role}
              </Badge>
              <Badge variant={user.status === 'Active' ? 'default' : 'outline'} className="text-xs">
                {user.status}
              </Badge>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const renderDataAnalysis = (data: any) => (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="text-center p-3 bg-muted/30 rounded-lg">
          <div className="text-xl font-bold text-chart-3" data-testid="total-requests">
            {data.summary?.totalRequests?.toLocaleString()}
          </div>
          <div className="text-sm text-muted-foreground">Total Requests</div>
        </div>
        <div className="text-center p-3 bg-muted/30 rounded-lg">
          <div className="text-xl font-bold text-blue-600" data-testid="avg-response-time">
            {data.summary?.averageResponseTime}ms
          </div>
          <div className="text-sm text-muted-foreground">Avg Response</div>
        </div>
        <div className="text-center p-3 bg-muted/30 rounded-lg">
          <div className="text-xl font-bold text-green-600" data-testid="error-rate">
            {(data.summary?.errorRate * 100).toFixed(2)}%
          </div>
          <div className="text-sm text-muted-foreground">Error Rate</div>
        </div>
        <div className="text-center p-3 bg-muted/30 rounded-lg">
          <div className="text-xl font-bold text-purple-600" data-testid="uptime">
            {data.summary?.uptimePercentage}%
          </div>
          <div className="text-sm text-muted-foreground">Uptime</div>
        </div>
      </div>
      
      {data.insights && (
        <div className="space-y-2">
          <h4 className="font-medium">Key Insights:</h4>
          <ul className="space-y-1">
            {data.insights.map((insight: string, index: number) => (
              <li key={index} className="text-sm text-muted-foreground flex items-start" data-testid={`insight-${index}`}>
                <i className="fas fa-lightbulb mr-2 mt-0.5 text-yellow-500"></i>
                {insight}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );

  const renderResult = () => {
    switch (toolName) {
      case 'project_status':
        return renderProjectStatus(result);
      case 'user_management':
        return renderUserManagement(result);
      case 'data_analysis':
        return renderDataAnalysis(result);
      default:
        return (
          <pre className="text-sm bg-muted p-3 rounded overflow-auto">
            {JSON.stringify(result, null, 2)}
          </pre>
        );
    }
  };

  return (
    <Card className="tool-card" data-testid={`tool-result-${toolName}`}>
      <CardHeader className="px-4 py-3 border-b border-border bg-muted/50">
        <div className="flex items-center space-x-2">
          <i className={`${getToolIcon(toolName)} ${getToolColor(toolName)}`}></i>
          <span className="font-medium capitalize">
            {toolName.replace('_', ' ')} Results
          </span>
          <Badge variant="outline" className="text-xs bg-green-100 text-green-800">
            Success
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="p-4">
        {renderResult()}
      </CardContent>
    </Card>
  );
}
